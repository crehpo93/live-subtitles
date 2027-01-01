# English listener

The weights are NVIDIA's
[parakeet-tdt_ctc-110m](https://huggingface.co/nvidia/parakeet-tdt_ctc-110m) (CC BY 4.0),
taught further for this app on real conversations, so that it mishears less when people
talk at home or across a table. It learned from recordings that come with what was said:

- [EdAcc](https://groups.inf.ed.ac.uk/edacc/), the Edinburgh International Accents of
  English Corpus, Sanabria et al., University of Edinburgh (CC BY-SA 4.0): friends chatting
  in many accents
- [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/), University of Edinburgh and
  partners (CC BY 4.0): meetings, recorded by one microphone on the table
- [DiPCo](https://zenodo.org/records/8122551), the Dinner Party Corpus, Van Segbroeck et al.,
  Amazon (CDLA-Permissive 1.0): dinners, recorded close by and from across the room

Because EdAcc is share-alike, the files in this folder are offered under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Changes made for this app: the further teaching above; and the weights put into the ONNX export by
[OpenVoiceOS](https://huggingface.co/OpenVoiceOS-Model-Exports/nvidia-parakeet-tdt_ctc-110m-onnx)
(CC BY 4.0) and reduced, `encoder.onnx` to 4 bits in blocks of 32 with 8 bits for the convolutions one step wide, and
`speller.onnx` to 8 bits.

Its word pieces are in `../parakeet-words.js`. How it was taught is in `dev/conversations/`.
