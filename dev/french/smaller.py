# Makes a listener's encoder small for a phone: 4-bit weights in blocks of 32, and 8 bits for the
# convolutions one step wide. Those are plain matrix products, so they are written as such first:
# as 8-bit convolutions, with one scale for a whole layer, they lost far more (see
# ../conversations/measured.md). The few other convolutions stay whole.
import logging
import numpy as np
import onnx
from onnx import helper as h, numpy_helper as H
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer


def smaller(model, out):
    logging.disable(logging.WARNING)
    g = model.graph
    weights, nodes, wide = {i.name: i for i in g.initializer}, [], []
    for n in g.node:
        w = weights.get(n.input[1]) if n.op_type == 'Conv' else None
        group = next((a.i for a in n.attribute if a.name == 'group'), 1)
        if w is None or len(w.dims) != 3 or w.dims[2] != 1 or group != 1:
            nodes.append(n)
            continue
        name = f'wide{len(wide)}'
        g.initializer.append(H.from_array(np.ascontiguousarray(H.to_array(w)[:, :, 0].T), name + '.weight'))
        g.initializer.remove(w)
        nodes.append(h.make_node('Transpose', [n.input[0]], [name + '.in'], perm=[0, 2, 1]))
        nodes.append(h.make_node('MatMul', [name + '.in', name + '.weight'], [name + '.product'], name=name))
        last = name + '.product'
        if len(n.input) > 2:
            nodes.append(h.make_node('Add', [last, n.input[2]], [name + '.sum']))
            last = name + '.sum'
        nodes.append(h.make_node('Transpose', [last], [n.output[0]], perm=[0, 2, 1]))
        wide.append(name)
    del g.node[:]
    g.node.extend(nodes)
    for bits, leave in (4, wide), (8, []):
        q = MatMulNBitsQuantizer(model, bits=bits, block_size=32, is_symmetric=False, accuracy_level=4, nodes_to_exclude=leave)
        q.process()
        model = q.model.model
    used = {i for n in model.graph.node for i in n.input}
    keep = [i for i in model.graph.initializer if i.name in used]
    del model.graph.initializer[:]
    model.graph.initializer.extend(keep)
    onnx.save(model, out)
