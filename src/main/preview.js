'use strict';

// Runs the current settings on a single image, into a throwaway folder, so the
// result can be judged before committing a whole batch. Nothing is written to
// the output folders.

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const paths = require('./paths');
const gpu = require('./gpu');
const { upscaleArgs, compressFlags } = require('./pipeline');

const ROOT = path.join(os.tmpdir(), 'clarix-preview');
let active = false;
let counter = 0;

const run = (bin, args, cwd) => new Promise((resolve, reject) => {
  execFile(bin, args, { cwd, windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, _out, stderr) => {
    if (err) reject(new Error(`${path.basename(bin)} failed. ${String(stderr).trim().split(/\r?\n/).slice(-2).join(' ').slice(-200)}`.trim()));
    else resolve();
  });
});

const isRunning = () => active;

async function previewImage({ file, settings }) {
  if (active) return { success: false, error: 'A preview is already being made.' };
  if (typeof file !== 'string' || !paths.IMAGE_RE.test(file) || !fs.existsSync(file)) return { success: false, error: 'That image could not be found.' };
  active = true;
  try {
    const mode = settings.pipelineMode;
    // A new folder each time, so the window never shows a cached earlier one.
    await fs.promises.rm(ROOT, { recursive: true, force: true }).catch(() => {});
    const dir = path.join(ROOT, `${Date.now()}-${++counter}`);
    await fs.promises.mkdir(dir, { recursive: true });
    let current = file;

    if (mode !== 'compress') {
      const bin = paths.getUpscaylBin();
      if (!fs.existsSync(bin)) throw new Error('The upscaling engine is missing. Open Settings and choose Run setup again.');
      const format = ['png', 'jpg', 'webp'].includes(settings.upscaylFormat) ? settings.upscaylFormat : 'png';
      const out = path.join(dir, `upscaled.${format}`);
      const gpuId = await gpu.resolveGpuId(settings.upscaylGpu);
      await run(bin, ['-i', file, '-o', out, ...upscaleArgs(settings, gpuId)], path.dirname(bin));
      if (!fs.existsSync(out)) throw new Error('The engine produced no output for this image.');
      current = out;
    }

    if (mode !== 'upscale') {
      const bin = paths.getCaesiumBin();
      if (!fs.existsSync(bin)) throw new Error('The compression tool is missing. Open Settings and choose Run setup again.');
      const outDir = path.join(dir, 'compressed');
      await fs.promises.mkdir(outDir);
      await run(bin, [...compressFlags(settings), '-o', outDir, current]);
      const [made] = fs.readdirSync(outDir);
      if (!made) throw new Error('The compressor produced no output for this image.');
      current = path.join(outDir, made);
    }
    return { success: true, path: current, size: fs.statSync(current).size, originalSize: fs.statSync(file).size };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    active = false;
  }
}

module.exports = { previewImage, isRunning };
