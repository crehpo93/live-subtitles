# Live Spanish subtitles

A web app for iPhone and iPad. It listens to people speaking English and shows
large Spanish subtitles as they talk. Open it in Safari, or add it to the Home
Screen to use it as an app.

- **Free mode:** Safari turns speech into text and a translation model
  ([opus-mt-en-es](https://huggingface.co/Xenova/opus-mt-en-es)) runs on the device.
- **As a Home Screen app:** iPhones do not offer Safari's speech recognition there,
  so [Moonshine](https://huggingface.co/onnx-community/moonshine-base-ONNX) listens on
  the device instead. Add `?app` to the address to try this in any browser.
- **Voices mode (optional):** [Soniox](https://soniox.com) listens, tells the
  voices apart and translates, so each person can be given a name. It is a paid
  service and needs your own key.

The key is typed into the app and stays on that device. **Never add a key to this
repository: it is public.**

## Files

- `docs/`: the app, served by GitHub Pages
- `docs/slang.js`: slang and idioms, the place to fix a phrase that translates badly
- `dev/`: tests and a local test server

## Testing

With [Node.js](https://nodejs.org) installed:

```
node --test dev/*.test.mjs
node dev/serve.mjs
```