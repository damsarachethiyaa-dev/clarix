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
const orientation = require('./orientation');
const { upscaleArgs, compressFlags, targetKind, limitBytes } = require('./pipeline');

let root = ''; // this session's folder; earlier previews stay viewable until the app closes
let active = false;
let counter = 0;
let child = null;

const run = (bin, args, cwd) => new Promise((resolve, reject) => {
  child = execFile(bin, args, { cwd, windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, _out, stderr) => {
    child = null;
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
    if (!root) root = fs.mkdtempSync(path.join(os.tmpdir(), 'clarix-preview-'));
    const dir = path.join(root, String(++counter));
    await fs.promises.mkdir(dir, { recursive: true });
    let current = file;
    let turn = await orientation.readOrientation(file);
    if (turn > 1 && (mode !== 'compress' || targetKind(settings, file) !== 'jpeg')) {
      current = path.join(dir, 'upright.png');
      await orientation.writeUpright(file, turn, current);
      turn = 1;
    }

    if (mode !== 'compress') {
      const bin = paths.getUpscaylBin();
      if (!fs.existsSync(bin)) throw new Error('The upscaling engine is missing. Open Settings and choose Run setup again.');
      const format = ['png', 'jpg', 'webp'].includes(settings.upscaylFormat) ? settings.upscaylFormat : 'png';
      const out = path.join(dir, `upscaled.${format}`);
      const gpuId = await gpu.resolveGpuId(settings.upscaylGpu);
      await run(bin, ['-i', current, '-o', out, ...upscaleArgs(settings, gpuId)], path.dirname(bin));
      if (!fs.existsSync(out)) throw new Error('The engine produced no output for this image.');
      current = out;
    }

    if (mode !== 'upscale') {
      const bin = paths.getCaesiumBin();
      if (!fs.existsSync(bin)) throw new Error('The compression tool is missing. Open Settings and choose Run setup again.');
      const outDir = path.join(dir, 'compressed');
      await fs.promises.mkdir(outDir);
      await run(bin, [...compressFlags(settings, current, turn > 1), '-o', outDir, current]);
      const [made] = fs.readdirSync(outDir);
      if (!made || !fs.statSync(path.join(outDir, made)).size) throw new Error('The compressor produced no output for this image.');
      current = path.join(outDir, made);
      if (turn > 1 && !settings.caesiumKeepMeta) await orientation.keepOnlyOrientation(current, turn);
    }
    const size = fs.statSync(current).size;
    const limit = mode === 'upscale' ? 0 : limitBytes(settings);
    return { success: true, path: current, size, originalSize: fs.statSync(file).size, overLimit: limit > 0 && size > limit };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    active = false;
  }
}

// On quit: stop a preview that is still being made and remove what was made.
function dispose() {
  try { child?.kill(); } catch {}
  if (root) { try { fs.rmSync(root, { recursive: true, force: true }); } catch {} }
  root = '';
}

module.exports = { previewImage, isRunning, dispose };
