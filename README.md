# Live Spanish subtitles

A web app for iPhone and iPad. It listens to people speaking English and shows
large Spanish subtitles as they talk. Open it in Safari, or add it to the Home
Screen to use it as an app.

It is free: no account, no key and no paid service.

- **In a Safari tab:** Safari turns speech into text and a translation model
  ([opus-mt-en-es](https://huggingface.co/Xenova/opus-mt-en-es)) runs on the device.
- **As a Home Screen app:** iPhones do not offer Safari's speech recognition there,
  so [Moonshine](https://huggingface.co/onnx-community/moonshine-base-ONNX) listens on
  the device instead. Add `?app` to the address to try this in any browser.
- **Voices:** a small model
  ([WeSpeaker ResNet34](https://huggingface.co/onnx-community/wespeaker-voxceleb-resnet34-LM),
  CC BY 4.0) tells people apart on the device, so each one can be given a name.
- **Spanish from Spain:** the translation is adjusted to how people speak in Spain
  (vosotros, "he ido", zumo), with a few words from Aragón.

## Files

- `docs/`: the app, served by GitHub Pages
- `docs/slang.js`: slang and idioms, the place to fix a phrase that translates badly
- `docs/spain.js`: Spanish from Spain; the Aragón words are in their own list
- `dev/`: tests and a local test server

## Testing

With [Node.js](https://nodejs.org) installed:

```
node --test dev/*.test.mjs
node dev/serve.mjs
```