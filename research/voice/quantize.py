import onnx,numpy as np
from onnx import numpy_helper as nh,helper as h,TensorProto as T
m=onnx.load('piper/vits-piper-en_GB-vctk-medium/en_GB-vctk-medium.onnx');g=m.graph
print(m.opset_import,len(g.node));use={}
for n in g.node:
    for k,i in enumerate(n.input):use.setdefault(i,[]).append((n.op_type,k))
new=[];nodes=[];tot=0
for t in list(g.initializer):
    a=nh.to_array(t)
    if a.dtype!=np.float32 or a.size<4000: new.append(t);tot+=a.nbytes;continue
    ax=1 if ('ConvTranspose',1) in use.get(t.name,[]) else 0
    if a.ndim<2: new.append(t);tot+=a.nbytes;continue
    r=tuple(i for i in range(a.ndim) if i!=ax);sc=np.maximum(np.abs(a).max(axis=r),1e-9).astype(np.float32)/127
    sh=[1]*a.ndim;sh[ax]=-1;q=np.clip(np.round(a/sc.reshape(sh)),-127,127).astype(np.int8);tot+=q.nbytes
    new+= [nh.from_array(q,t.name+'_q'),nh.from_array(sc,t.name+'_s')]
    nodes.append(h.make_node('DequantizeLinear',[t.name+'_q',t.name+'_s'],[t.name],axis=ax))
del g.initializer[:];g.initializer.extend(new);old=list(g.node);del g.node[:];g.node.extend(nodes+old)
for n in g.node:n.doc_string='';
print(len(nodes),tot/1e6);onnx.save(m,'jarvis.onnx')
