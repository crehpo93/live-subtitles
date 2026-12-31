# Makes docs/listener-en-1 (see its CREDITS.md):
#   python make-english.py <nvidia parakeet .nemo unpacked> <the folder taught further> <OpenVoiceOS folder, not int8> <out folder>
# Needs: pip install numpy onnx onnx_ir onnxruntime
# The checkpoints are read without PyTorch, and nothing in them is run.
import collections, os, pickle, re, sys, zipfile
import numpy as np
import onnx
from onnx import TensorProto as T, helper as h, numpy_helper as H
from onnxruntime.quantization import QuantType, quantize_dynamic
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer

NVIDIA, TAUGHT, GRAPHS, OUT = sys.argv[1:]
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


old, new = fold(load(NVIDIA)), fold(load(TAUGHT))
by_shape = collections.defaultdict(list)
for k, v in old.items():
    if v.dtype != np.float32 or not v.ndim: continue
    for turned in (False, True) if v.ndim == 2 else (False,):
        w = v.T if turned else v
        by_shape[w.shape].append((k, turned, w))
gates = lambda w: np.concatenate([np.split(w, 4)[i] for i in (0, 3, 1, 2)])
rnn = 'decoder.prediction.dec_rnn.lstm.'
def lstm(sd): return {'W': gates(sd[rnn + 'weight_ih_l0'])[None], 'R': gates(sd[rnn + 'weight_hh_l0'])[None], 'B': np.concatenate([gates(sd[rnn + 'bias_ih_l0']), gates(sd[rnn + 'bias_hh_l0'])])[None]}
a, b = lstm(old), lstm(new)
for k in a: by_shape[a[k].shape].append(('lstm ' + k, False, a[k])); new['lstm ' + k] = b[k]
def put(name):
    model = onnx.load(f'{GRAPHS}/{name}.onnx'); n = 0; odd = []
    for t in model.graph.initializer:
        x = H.to_array(t)
        if x.dtype != np.float32 or x.size < 16: continue
        off, k, turned = min(((float(np.abs(w - x.reshape(shape)).max()), k, turned) for shape in {x.shape, x.squeeze().shape} for k, turned, w in by_shape[shape]), default=(9, '', False))
        if off > 1e-4: odd.append((t.name, x.shape, off)); continue
        w = new[k].T if turned else new[k]; n += 1
        t.CopyFrom(H.from_array(np.ascontiguousarray(w, np.float32).reshape(x.shape), t.name))
    print(name, n, 'weights put,', 'left as they were:', odd); return model
os.makedirs(OUT, exist_ok=True)
q = MatMulNBitsQuantizer(put('encoder-model'), bits=4, block_size=32, is_symmetric=False, accuracy_level=4); q.process()
q.model.save_model_to_file(f'{OUT}/tmp.onnx', False)
quantize_dynamic(f'{OUT}/tmp.onnx', f'{OUT}/encoder.onnx', op_types_to_quantize=['Conv'], weight_type=QuantType.QUInt8)
onnx.save(put('decoder_joint-model'), f'{OUT}/tmp.onnx')
quantize_dynamic(f'{OUT}/tmp.onnx', f'{OUT}/speller.onnx', weight_type=QuantType.QUInt8, op_types_to_quantize=['MatMul', 'LSTM', 'Gather'])
os.remove(f'{OUT}/tmp.onnx')
