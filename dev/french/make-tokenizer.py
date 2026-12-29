# Rebuilds tokenizer.json so that the language translated from is split with its own list:
#   python make-tokenizer.py <folder of the ONNX translator, with source.spm and vocab.json> <tokenizer.json to write>
# Needs: pip install sentencepiece
import json, sys
import sentencepiece

folder, out = sys.argv[1:]
source = sentencepiece.SentencePieceProcessor(f'{folder}/source.spm')
scores = {source.id_to_piece(i): source.get_score(i) for i in range(source.get_piece_size())}
tokenizer = json.load(open(f'{folder}/tokenizer.json', encoding='utf-8'))
pieces = [piece for piece, _ in tokenizer['model']['vocab']]
# Pieces that only the other language has are kept, for writing, but never chosen for reading.
tokenizer['model']['vocab'] = [[p, 0 if p in ('</s>', '<unk>') else scores.get(p, -100)] for p in pieces]
tokenizer['model']['unk_id'] = pieces.index('<unk>')
json.dump(tokenizer, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
