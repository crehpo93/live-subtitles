# Makes docs/listener-fr-2 from three open models (see its CREDITS.md):
#   python make-listener.py <nvidia .nemo unpacked> <linto .nemo unpacked, or the folder taught further in dev/conversations> <OpenVoiceOS model.onnx> <out folder>
# Needs: pip install numpy onnx onnx_ir onnxruntime
# The checkpoints are read without PyTorch, and nothing in them is run.
import collections, os, pickle, re, sys, zipfile
import numpy as np
import onnx
from onnx import TensorProto as T, helper as h, numpy_helper as H
from onnxruntime.quantization import QuantType, quantize_dynamic
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer

NVIDIA, LINTO, GRAPH, OUT = sys.argv[1:]
TYPES = {'FloatStorage': np.float32, 'LongStorage': np.int64, 'HalfStorage': np.float16, 'IntStorage': np.int32}


def load(folder):
    if os.path.exists(f'{folder}/model.safetensors'):  # taught further with transformers: the same weights under other names
        from safetensors.numpy import load_file
        out = {}
        for k, v in load_file(f'{folder}/model.safetensors').items():
            k = re.sub(r'\b([qkv])_proj\b', r'linear_\1', k.replace('relative_k_proj', 'linear_pos')).replace('o_proj', 'linear_out').replace('conv.norm.', 'conv.batch_norm.')
            k = re.sub(r'\bbias_([uv])$', r'pos_bias_\1', k)
            for a, b in (('encoder.subsampling.linear', 'encoder.pre_encode.out'), ('encoder.subsampling.layers', 'encoder.pre_encode.conv'), ('decoder.embedding', 'decoder.prediction.embed'),
                         ('decoder.lstm', 'decoder.prediction.dec_rnn.lstm'), ('decoder.decoder_projector', 'joint.pred'), ('encoder_projector', 'joint.enc'), ('joint.head', 'joint.joint_net.2')): k = k.replace(a, b) if k.startswith(a) else k
            out[k] = v
        return out
    z = zipfile.ZipFile(f'{folder}/model_weights.ckpt')
    name = next(n for n in z.namelist() if n.endswith('data.pkl'))
    root = name[:-len('data.pkl')]

    def tensor(storage, offset, size, stride, *_):
        kind, key = storage
        d = np.frombuffer(z.read(f'{root}data/{key}'), TYPES[kind])
        return np.lib.stride_tricks.as_strided(d[offset:], size, [s * d.itemsize for s in stride]).copy() if size else d[offset]

    class Reader(pickle.Unpickler):
        def find_class(self, module, name):
            if module == 'torch' and name.endswith('Storage'): return name
            if (module, name) == ('torch._utils', '_rebuild_tensor_v2'): return tensor
            if (module, name) == ('collections', 'OrderedDict'): return collections.OrderedDict
            raise pickle.UnpicklingError(f'{module}.{name}')

        def persistent_load(self, pid): return pid[1], pid[2]

    return Reader(z.open(name)).load()


# The export has each batch norm folded into the convolution before it.
def fold(sd):
    for k in [k for k in sd if k.endswith('batch_norm.running_var')]:
        b = k[:-len('running_var')]
        c = b.replace('batch_norm.', 'depthwise_conv.')
        g = sd[b + 'weight'] / np.sqrt(sd[k] + 1e-5)
        sd[c + 'bias'] = (sd.get(c + 'bias', 0) - sd[b + 'running_mean']) * g + sd[b + 'bias']
        sd[c + 'weight'] = sd[c + 'weight'] * g[:, None, None]
    return sd


# 1. Every weight of NVIDIA's in the graph is found by its values, and LinTO's put there.
old, new = fold(load(NVIDIA)), fold(load(LINTO))
model = onnx.load(GRAPH)
g = model.graph
by_shape = collections.defaultdict(list)
for k, v in old.items():
    if v.dtype != np.float32 or not v.ndim: continue
    for turned in (False, True) if v.ndim == 2 else (False,):
        w = v.T if turned else v
        by_shape[w.shape].append((k, turned, w))
for t in g.initializer:
    x = H.to_array(t)
    if x.dtype != np.float32 or x.size < 16: continue
    off, k, turned = min(((float(np.abs(w - x.reshape(shape)).max()), k, turned)
                          for shape in {x.shape, x.squeeze().shape} for k, turned, w in by_shape[shape]), default=(9, '', False))
    assert off < 1e-4, f'{t.name} was not found'
    if k not in new: continue  # the CTC layer, left out below
    w = new[k].T if turned else new[k]
    t.CopyFrom(H.from_array(np.ascontiguousarray(w, np.float32).reshape(x.shape), t.name))

# 2. The graph ends before the CTC layer.
big = {i.name for i in g.initializer if list(i.dims)[:2] == [1025, 512]}
end = next(n.input[0] for n in g.node if n.op_type == 'Conv' and big & set(n.input))
for n in g.node:
    n.input[:] = ['encoded' if i == end else i for i in n.input]
    n.output[:] = ['encoded' if i == end else i for i in n.output]
del g.output[:]
g.output.append(h.make_tensor_value_info('encoded', T.FLOAT, None))
need, keep = {'encoded'}, []
for n in reversed(g.node):
    if set(n.output) & need:
        keep.append(n)
        need |= set(n.input)
weights = [i for i in g.initializer if i.name in need]
del g.node[:], g.initializer[:]
g.node.extend(reversed(keep))
g.initializer.extend(weights)

# 3. Smaller: 4-bit weights in blocks of 32, 8-bit convolutions.
os.makedirs(OUT, exist_ok=True)
q = MatMulNBitsQuantizer(model, bits=4, block_size=32, is_symmetric=False, accuracy_level=4)
q.process()
q.model.save_model_to_file(f'{OUT}/tmp.onnx', False)
quantize_dynamic(f'{OUT}/tmp.onnx', f'{OUT}/encoder.onnx', op_types_to_quantize=['Conv'], weight_type=QuantType.QUInt8)

# 4. The speller: the last piece and a moment of sound in, a score for each piece out.
W = {k: v.astype(np.float32) for k, v in new.items() if k.startswith(('decoder.', 'joint.'))}
rnn = 'decoder.prediction.dec_rnn.lstm.'
gates = lambda w: np.concatenate([np.split(w, 4)[i] for i in (0, 3, 1, 2)])  # PyTorch and ONNX order them differently
parts = {
    'emb': W['decoder.prediction.embed.weight'],
    'W': gates(W[rnn + 'weight_ih_l0'])[None], 'R': gates(W[rnn + 'weight_hh_l0'])[None],
    'B': np.concatenate([gates(W[rnn + 'bias_ih_l0']), gates(W[rnn + 'bias_hh_l0'])])[None],
    'ew': W['joint.enc.weight'].T, 'eb': W['joint.enc.bias'], 'pw': W['joint.pred.weight'].T, 'pb': W['joint.pred.bias'],
    'jw': W['joint.joint_net.2.weight'].T, 'jb': W['joint.joint_net.2.bias'], 'ax': np.array([1]),
}
N, V = h.make_node, h.make_tensor_value_info
state = lambda name: V(name, T.FLOAT, [1, 1, 640])
graph = h.make_graph([
    N('Gather', ['emb', 'last'], ['e']),
    N('LSTM', ['e', 'W', 'R', 'B', '', 'h', 'c'], ['y', 'h2', 'c2'], hidden_size=640),
    N('Squeeze', ['y', 'ax'], ['y1']),
    N('MatMul', ['y1', 'pw'], ['p0']), N('Add', ['p0', 'pb'], ['p1']),
    N('MatMul', ['moment', 'ew'], ['m0']), N('Add', ['m0', 'eb'], ['m1']),
    N('Add', ['p1', 'm1'], ['s0']), N('Relu', ['s0'], ['s1']),
    N('MatMul', ['s1', 'jw'], ['o0']), N('Add', ['o0', 'jb'], ['scores']),
], 'speller', [V('last', T.INT64, [1, 1]), V('moment', T.FLOAT, [1, 1, 512]), state('h'), state('c')],
    [V('scores', T.FLOAT, [1, 1, 1025]), state('h2'), state('c2')],
    [H.from_array(np.ascontiguousarray(a), name) for name, a in parts.items()])
speller = h.make_model(graph, opset_imports=[h.make_opsetid('', 17)], ir_version=8)
onnx.checker.check_model(speller)
onnx.save(speller, f'{OUT}/tmp.onnx')
quantize_dynamic(f'{OUT}/tmp.onnx', f'{OUT}/speller.onnx', weight_type=QuantType.QUInt8, op_types_to_quantize=['MatMul', 'LSTM', 'Gather'])
os.remove(f'{OUT}/tmp.onnx')
