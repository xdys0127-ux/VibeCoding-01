"""Build the local accessory classifier from the pinned TinyCLIP export.
Usage: python prepare-forest-accessories.py model_quantized.onnx tokenizer.json output.onnx
Requires onnx, onnxruntime, numpy and tokenizers. Only needed to regenerate weights.
"""
import sys
import numpy as np
import onnx
import onnxruntime as ort
from onnx import helper, numpy_helper, TensorProto
from tokenizers import Tokenizer

source, tokenizer_path, destination = sys.argv[1:]
# Each independent contrast compares an accessory with plausible alternatives in its crop.
contrasts = [
    (["a person wearing eyeglasses", "a face with spectacles and glasses frames"],
     ["a face with bare eyes", "a portrait of a face without glasses"]),
    (["a person wearing large over-ear headphones", "a headset on a person's head"],
     ["a portrait with visible hair and bare ears", "a person with uncovered ears"]),
    (["a closeup of a necklace around a person's neck", "jewelry, a chain and pendant necklace worn on the chest"],
     ["a bare neck and a plain shirt collar", "a person's neck and shoulders in a t-shirt"]),
    (["earrings dangling from a person's ears", "a person wearing shiny hoop earrings"],
     ["a closeup portrait showing plain ears and hair", "a person's unadorned earlobes"]),
    (["a person wearing a thick winter scarf around their neck", "a knitted scarf wrapped around a person's neck"],
     ["a person's bare neck and shirt collar", "a person wearing a plain crew neck t-shirt"]),
]
prompts = [p for pair in contrasts for group in pair for p in group]
tok = Tokenizer.from_file(tokenizer_path)
encoded = tok.encode_batch(prompts)
length = max(len(e.ids) for e in encoded)
ids = np.array([e.ids + [0]*(length-len(e.ids)) for e in encoded],dtype=np.int64)
mask = np.array([[1]*len(e.ids) + [0]*(length-len(e.ids)) for e in encoded],dtype=np.int64)
session = ort.InferenceSession(source, providers=['CPUExecutionProvider'])
text, = session.run(['text_embeds'], {'input_ids':ids, 'attention_mask':mask, 'pixel_values':np.zeros((1,3,224,224),np.float32)})
weights=[]
for i in range(0,len(text),4):
    weights.append(text[i:i+2].mean(axis=0)-text[i+2:i+4].mean(axis=0))
# Strip the tokenizer and entire language encoder from the browser model.
onnx.utils.extract_model(source,destination,['pixel_values'],['image_embeds'])
model=onnx.load(destination)
model.graph.initializer.append(numpy_helper.from_array(np.stack(weights,axis=1),'accessory_prompts'))
model.graph.node.append(helper.make_node('MatMul',['image_embeds','accessory_prompts'],['margins']))
del model.graph.output[:]
model.graph.output.append(helper.make_tensor_value_info('margins',TensorProto.FLOAT,['image_batch_size',5]))
onnx.checker.check_model(model)
onnx.save(model,destination)
