# Clarix

> AI batch image upscaling and compression for Windows. Free, offline, private.

Clarix upscales images up to 4x with [upscayl-ncnn](https://github.com/upscayl/upscayl-ncnn) and compresses them with [caesium-clt](https://github.com/Lymphatus/caesium-clt). Everything runs on your own PC.

## Features

- Whole folders or single images, with drag and drop
- Upscale + compress, upscale only, or compress only
- Home screen with ready-made tasks shown as short moving demos, your own presets, recent runs and totals
- History of past runs that can be opened or used again
- Resize to a longest side, skip single images, keep file dates
- Best quality by default: lossless output and an extra detail pass, with faster levels one click away
- Phone photos stay the right way up
- Try the settings on one image before running the batch
- Model, scale, format, quality and a per-file size limit on the main screen
- Paste a screenshot with Ctrl+V
- GPU accelerated (Vulkan: NVIDIA, AMD, Intel)
- Live progress with pause, resume and cancel
- Never overwrites a file it did not create
- Before / after comparison viewer
- Disk space check before a run
- Light and dark themes

## Run from source

Requires Node.js 22.12 or newer.

```bash
git clone https://github.com/damsarachethiyaa-dev/clarix.git
cd clarix
npm install
npm start
```

The AI models are not stored in git. Put the `.param` and `.bin` files from
[Upscayl](https://github.com/upscayl/upscayl/tree/main/resources/models) in `src/models/`
before upscaling or building. On first launch Clarix downloads the two engines
it needs and verifies their checksums.

```bash
npm test        # full test suite
npm run build   # Windows installer in dist/
```

## Credits and licence

Clarix is made by Chethiya Rathnasekara. It is based on
[PixelForge](https://github.com/refora-technologies/pixelforge), © 2026 Refora Technologies.

Licensed under [GPL-3.0](LICENSE).
