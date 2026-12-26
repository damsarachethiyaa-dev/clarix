<div align="center">

  <img src="docs/media/app-logo.png" width="96" alt="Clarix icon" />

  # Clarix

  ### Make images bigger, sharper and lighter on Windows

  **AI enlarging and lossless compression in one simple app. Free, offline and private.**

  <br />

  <p>
    <a href="https://github.com/damsarachethiyaa-dev/clarix/releases/latest"><img src="https://img.shields.io/github/v/release/damsarachethiyaa-dev/clarix?style=for-the-badge&label=DOWNLOAD%20FOR%20WINDOWS&labelColor=23272e&color=0078D4" alt="Download Clarix for Windows" /></a>
  </p>

  <p>
    <a href="https://github.com/damsarachethiyaa-dev/clarix/releases"><img src="docs/media/readme-stats.svg" width="606" alt="Total downloads and latest release" /></a>
  </p>

  <br />

  <img src="docs/media/home.webp" width="860" alt="The Clarix home screen, where every task plays a short demo of what it does" />

</div>

---

## What it does

- **Makes images up to 4× larger** with AI that adds real-looking detail. Separate models for photos and for drawings.
- **Makes files smaller**, for websites, for email or just to save space. Set a size limit and Clarix fits each file under it, or tells you when it can't.
- **Best quality by default:** lossless output and an extra detail pass. Faster levels are one click away.
- **Try on one image first** and compare before and after, before running a whole folder.
- **Phone photos stay the right way up.**
- **Your own presets**, a history you can run again, resize, 3 output formats, pause and resume.
- **Your originals are never changed**, and nothing is uploaded.

<div align="center">
  <img src="docs/media/enhance.webp" width="860" alt="Before and after: a small blurry kitten photo on the left, the enlarged sharp one on the right" />
</div>

## Install

1. Download **Clarix-Setup.exe** from [the latest release](https://github.com/damsarachethiyaa-dev/clarix/releases/latest).
2. Run it. The installer isn't signed, so Windows may show "Windows protected your PC": choose **More info**, then **Run anyway**.
3. On first start Clarix downloads its two engines (about 25 MB) and checks them. The AI models are already included.

Needs Windows 10 or 11 (64-bit) and a graphics card with Vulkan: NVIDIA, AMD or Intel.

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
before enlarging images or building.

```bash
npm test        # full test suite, needs a graphics card
npm run build   # Windows installer in dist/
```

## Credits and licence

Clarix is made by [Chethiya Rathnasekara](https://github.com/damsarachethiyaa-dev). It is a modified version of
[PixelForge](https://github.com/refora-technologies/pixelforge), © 2026 Refora Technologies, changed since December 2026.

- Enlarging: [upscayl-ncnn](https://github.com/upscayl/upscayl-ncnn) and the AI models that ship with [Upscayl](https://github.com/upscayl/upscayl). The models keep their own authors' terms.
- Compressing: [caesium-clt](https://github.com/Lymphatus/caesium-clt)
- Demo pictures: stills from the short film KEEP IT LIT and an ink drawing, made for this project's author

Licensed under [GPL-3.0](LICENSE).
