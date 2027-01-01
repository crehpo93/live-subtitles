# French listener

The weights are LINAGORA's
[linto_stt_fr_fastconformer_pc](https://huggingface.co/linagora/linto_stt_fr_fastconformer_pc)
(CC BY 4.0), which is NVIDIA's
[stt_fr_fastconformer_hybrid_large_pc](https://huggingface.co/nvidia/stt_fr_fastconformer_hybrid_large_pc)
(CC BY 4.0) taught further on about 10,000 hours of French, conversations and
meetings included.

For this app it was taught further on real conversations, so that it mishears less when
people talk at home or across a table: the development and test parts of
[SUMM-RE](https://huggingface.co/datasets/linagora/SUMM-RE), LINAGORA (CC BY-SA 4.0), group
conversations in French with what was said written down by people. Because SUMM-RE is
share-alike, the files in this folder are offered under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Changes made for this app:

- `encoder.onnx`: these weights put into the ONNX export of the NVIDIA model by
  [OpenVoiceOS](https://huggingface.co/OpenVoiceOS-Model-Exports/stt_fr_fastconformer_hybrid_large_pc_onnx)
  (CC BY 4.0), its last (CTC) layer left out, and reduced: 4-bit weights in blocks of
  32, and 8 bits for the convolutions one step wide.
- `speller.onnx`: the prediction and joint parts, written out as ONNX and reduced to 8 bits.

Its word pieces are in `../parakeet-fr-words.js`. `dev/french/` has the tools that made the files,
and `dev/conversations/` how it was taught.
