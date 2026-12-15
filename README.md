# Live Spanish subtitles

A web app for iPhone and iPad. It listens to people speaking English and shows
large Spanish subtitles as they talk. Open it in Safari, or add it to the Home
Screen to use it as an app.

It is free: no account, no key and no paid service.

- **Translator:** [opus-mt-en-es](https://huggingface.co/Helsinki-NLP/opus-mt-en-es)
  (Helsinki-NLP, CC BY 4.0), trained further for this app on film and series dialogue
  subtitled in Spain, from [OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles) by way of
  OPUS. It is in `docs/translator-1/` and runs on the device.
- **In a Safari tab:** Safari turns speech into text.
- **As a Home Screen app:** iPhones do not offer Safari's speech recognition there,
  so [Parakeet TDT-CTC 110M](https://huggingface.co/nvidia/parakeet-tdt_ctc-110m)
  (NVIDIA, CC BY 4.0, [converted](https://huggingface.co/OpenVoiceOS-Model-Exports/nvidia-parakeet-tdt_ctc-110m-onnx)
  by OpenVoiceOS) listens on the device instead. Add `?app` to the address to try this
  in any browser.
- **Voices:** a small model
  ([WeSpeaker ResNet34](https://huggingface.co/onnx-community/wespeaker-voxceleb-resnet34-LM),
  CC BY 4.0) tells people apart on the device, so each one can be given a name. Tap a
  name at the top to see only what that person says.
- **Spanish from Spain:** the translation is adjusted to how people speak in Spain
  (vosotros, "he ido", zumo), with a few words from Aragón.

## Files

- `docs/`: the app, served by GitHub Pages
- `docs/translator-1/`: the translator. Phones keep it, so a new one needs a new folder name
- `docs/slang.js`: slang and idioms, the place to fix a phrase that translates badly
- `docs/spain.js`: Spanish from Spain; the Aragón words are in their own list
- `dev/`: tests and a local test server

## Testing

With [Node.js](https://nodejs.org) installed:

```
node --test dev/*.test.mjs
node dev/serve.mjs
```