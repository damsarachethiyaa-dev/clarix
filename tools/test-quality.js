'use strict';

// Picture quality, checked on real output files: the defaults lose nothing,
// phone photos stay upright, and no combination writes an empty file.
//
//   npx electron tools/test-quality.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, nativeImage } = require('electron');

const ENGINES = path.join(app.getPath('appData'), 'clarix', 'bin');
const PROFILE = fs.mkdtempSync(path.join(os.tmpdir(), 'clx-quality-'));
app.setPath('userData', PROFILE);
app.setPath('documents', path.join(PROFILE, 'documents'));
fs.writeFileSync(path.join(PROFILE, 'config.json'), JSON.stringify({
  paths: { caesiumBin: path.join(ENGINES, 'caesiumclt.exe'), upscaylBin: path.join(ENGINES, 'upscayl-bin.exe') },
}));

const pipeline = require('../src/main/pipeline');
const preview = require('../src/main/preview');
const orientation = require('../src/main/orientation');
const { getSettings } = require('../src/main/settings');
const { makePng } = require('./lib/png');

let passed = 0, failed = 0;
const check = (name, ok, detail) => {
  if (ok) { passed++; console.log(`  PASS  ${name}`); }
  else { failed++; console.log(`  FAIL  ${name}${detail !== undefined ? ` — ${detail}` : ''}`); }
};

// Stored picture: blue, with a red top-left and a green top-right corner.
const W = 96, H = 64;
function photo(tag) {
  const px = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4, top = y < 24;
    const [r, g, b] = top && x < 24 ? [220, 0, 0] : top && x >= W - 24 ? [0, 200, 0] : [0, 0, 220];
    px[o] = b; px[o + 1] = g; px[o + 2] = r; px[o + 3] = 255;
  }
  return orientation.withOnlyOrientation(nativeImage.createFromBitmap(px, { width: W, height: H }).toJPEG(98), tag);
}
// Where red and green should be seen for each tag, and whether it stands up.
const SEEN = { 1: ['TL', 'TR'], 2: ['TR', 'TL'], 3: ['BR', 'BL'], 4: ['BL', 'BR'], 5: ['TL', 'BL'], 6: ['TR', 'BR'], 7: ['BR', 'TR'], 8: ['BL', 'TL'] };
function look(file) {
  const img = nativeImage.createFromPath(file), { width, height } = img.getSize(), b = img.toBitmap();
  const at = (fx, fy) => { const o = (Math.floor(fy * height) * width + Math.floor(fx * width)) * 4; return [b[o + 2], b[o + 1], b[o]]; };
  const corners = { TL: at(0.08, 0.08), TR: at(0.92, 0.08), BL: at(0.08, 0.92), BR: at(0.92, 0.92) };
  const find = (i) => Object.keys(corners).find(k => corners[k][i] > 130);
  return { red: find(0), green: find(1), width, height };
}

const dir = path.join(PROFILE, 'in');
const run = async (files, settings) => {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir);
  for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), data);
  return pipeline.runPipeline({ queue: [dir], settings: { ...getSettings(), ...settings } }, () => {});
};
const by = (r, name) => r.results.find(x => path.basename(x.original) === name) || {};

app.whenReady().then(async () => {
  try {
    const d = getSettings();
    console.log('\ndefaults');
    check('best quality out of the box', d.caesiumLossless === true && d.upscaylTta === true && d.upscaylScale === '4' && d.upscaylFormat === 'png');

    const png = makePng(300, 200, 5);
    let r = await run({ 'a.png': png }, { pipelineMode: 'compress' });
    const same = (f) => nativeImage.createFromPath(f).toBitmap().equals(nativeImage.createFromBuffer(png).toBitmap());
    check('PNG keeps every pixel', same(by(r, 'a.png').compressed));
    r = await run({ 'a.png': png }, { pipelineMode: 'compress', caesiumLossless: false, caesiumQuality: 92 });
    check('and on High too', same(by(r, 'a.png').compressed));

    console.log('\nno empty files');
    const jpg = photo(1);
    for (const caesiumLossless of [true, false]) for (const caesiumFormat of ['same', 'jpeg', 'png', 'webp']) for (const caesiumLongEdge of [0, 48]) {
      r = await run({ 'a.jpg': jpg, 'b.png': png }, { pipelineMode: 'compress', caesiumLossless, caesiumFormat, caesiumLongEdge });
      const sizes = ['a.jpg', 'b.png'].map(n => { try { return fs.statSync(by(r, n).compressed).size; } catch { return 0; } });
      check(`${caesiumLossless ? 'best' : 'high'}, ${caesiumFormat}, side ${caesiumLongEdge || 'kept'}`, sizes.every(Boolean), sizes.join());
    }

    console.log('\nphone photos stay upright');
    const photos = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(t => [`t${t}.jpg`, photo(t)]));
    const upright = (s, t) => s.red === SEEN[t][0] && s.green === SEEN[t][1] && (s.height > s.width) === (t >= 5);
    r = await run(photos, { pipelineMode: 'upscale', upscaylModel: 'upscayl-lite-4x', upscaylScale: '2', upscaylTta: false });
    for (let t = 1; t <= 8; t++) { const s = look(by(r, `t${t}.jpg`).upscaled); check(`enlarged, turn ${t}`, upright(s, t), JSON.stringify(s)); }
    r = await run(photos, { pipelineMode: 'compress', caesiumFormat: 'png' });
    for (let t = 1; t <= 8; t++) { const s = look(by(r, `t${t}.jpg`).compressed); check(`converted to PNG, turn ${t}`, upright(s, t), JSON.stringify(s)); }

    r = await run(photos, { pipelineMode: 'compress', caesiumLongEdge: 48 });
    let tags = true, sides = true;
    for (let t = 1; t <= 8; t++) {
      const f = by(r, `t${t}.jpg`).compressed;
      if (await orientation.readOrientation(f) !== t) tags = false;
      const { width, height } = await require('../src/main/imagesize').readImageSize(f);
      if (Math.max(width, height) !== 48) sides = false;
    }
    check('JPEG keeps its turning tag', tags);
    check('and is resized by its longest side', sides);

    const p = path.join(dir, 't6.jpg');
    const v = await preview.previewImage({ file: p, settings: { ...d, pipelineMode: 'both', upscaylModel: 'upscayl-lite-4x', upscaylScale: '2', upscaylTta: false } });
    check('the preview is upright too', v.success && upright(look(v.path), 6), v.error);

    const secret = Buffer.concat([jpg.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, 20]), Buffer.from('http://ns.adobe.GPS'.slice(0, 18)), photo(6).subarray(2)]);
    check('location and camera details are removed', !orientation.withOnlyOrientation(secret, 6).includes('adobe.GPS'));
  } catch (e) { failed++; console.log('  FAIL ', e.stack); }
  preview.dispose();
  console.log(`\n${passed} passed, ${failed} failed`);
  app.exit(failed ? 1 : 0);
});
