'use strict';

// The things Clarix adds on the main screen: run controls, trying one image,
// the size limit and pasting a screenshot. Uses the real engines.
//
//   npx electron tools/test-features.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow, clipboard, ClipboardItem, nativeImage } = require('electron');

const ENGINES = path.join(app.getPath('appData'), 'clarix', 'bin');
const PROFILE = fs.mkdtempSync(path.join(os.tmpdir(), 'clx-features-'));
app.setPath('userData', PROFILE);
app.setPath('documents', path.join(PROFILE, 'documents'));
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
fs.writeFileSync(path.join(PROFILE, 'config.json'), JSON.stringify({
  app: { setupDone: true, autoCheckUpdates: false, pipelineMode: 'compress' },
  paths: { caesiumBin: path.join(ENGINES, 'caesiumclt.exe'), upscaylBin: path.join(ENGINES, 'upscayl-bin.exe') },
}));

const { makePng } = require('./lib/png');
const INPUT = path.join(PROFILE, 'holiday');
fs.mkdirSync(INPUT);
fs.writeFileSync(path.join(INPUT, 'one.png'), makePng(640, 420, 1));
const SECOND = path.join(PROFILE, 'noise.png');
fs.writeFileSync(SECOND, makePng(1600, 1200, 7));

require('../main.js');
const store = require('../src/main/store');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const js = (code) => BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(code, true);
let passed = 0, failed = 0;
const check = (name, ok, detail) => {
  if (ok) { passed++; console.log(`  PASS  ${name}`); }
  else { failed++; console.log(`  FAIL  ${name}${detail !== undefined ? ` — ${detail}` : ''}`); }
};
async function waitFor(expr, timeout = 90000) {
  const t0 = Date.now();
  while (!(await js(`(()=>{try{return !!(${expr})}catch(e){return false}})()`))) {
    if (Date.now() - t0 > timeout) throw new Error(`timed out: ${expr}`);
    await sleep(100);
  }
}
const pick = (id, value) => js(`(()=>{const el=document.getElementById('${id}');el.value='${value}';el.dispatchEvent(new Event('change'));})()`);
const text = (id) => js(`document.getElementById('${id}').textContent`);
const tryIt = async () => {
  await js(`document.getElementById('stage-try').click(); null`);
  await waitFor(`document.getElementById('stage-tag-after').textContent==='Preview' && !document.getElementById('stage-try').disabled`);
};
const outputsEmpty = () => ['upscaled', 'compressed'].every(d => {
  const dir = path.join(PROFILE, 'documents', 'Clarix', d);
  return !fs.existsSync(dir) || fs.readdirSync(dir).length === 0;
});

app.whenReady().then(async () => {
  try {
    await sleep(1500);
    await js(`document.getElementById('setup-overlay').style.display='none'; addPaths([${JSON.stringify(INPUT)}]); null`);
    await waitFor(`document.querySelector('#strip .strip-item') && document.getElementById('stage-after').naturalWidth`);

    console.log('\nrun controls');
    await pick('run-quality', 40);
    await sleep(600);
    check('quality on the main screen is saved', store.get('caesium.quality') === 40, store.get('caesium.quality'));
    check('and Settings shows the same', (await js(`document.getElementById('set-caesium-quality').value`)) === '40');
    await pick('run-limit', '100');
    await sleep(600);
    check('size limit is saved', store.get('caesium.maxKb') === 100, store.get('caesium.maxKb'));
    check('quality is greyed out while a limit is set', await js(`document.getElementById('run-quality').disabled`));

    console.log('\ntry on this image');
    await tryIt();
    const sizeLine = await text('stage-size');
    check('shows the new file size', /→/.test(sizeLine), sizeLine);
    const bytes = await js(`fetch(document.getElementById('stage-after').src).then(r=>r.blob()).then(b=>b.size).catch(()=>-1)`);
    const shown = await js(`previews.get(stageSelected).size`);
    check('the preview fits under the limit', shown > 0 && shown <= 100 * 1024, `${shown} ${bytes}`);
    check('nothing is written to the output folders', outputsEmpty());

    await pick('run-limit', '0');
    await sleep(600);
    check('changing a setting drops the old preview', (await js(`previews.size`)) === 0);

    console.log('\nupscaling preview');
    await js(`document.querySelector('#mode-seg [data-mode="upscale"]').click(); null`);
    await sleep(600);
    check('predicted size is shown', /2,560 × 1,680/.test(await text('stage-size')), await text('stage-size'));
    await pick('run-scale', '2');
    await sleep(600);
    check('and follows the chosen scale', /1,280 × 840/.test(await text('stage-size')), await text('stage-size'));
    await tryIt();
    await waitFor(`document.getElementById('stage-after').naturalWidth===1280`, 15000);
    check('the preview really is 2× larger', true);
    check('still nothing in the output folders', outputsEmpty());

    console.log('\npreview and results');
    await js(`document.querySelector('#mode-seg [data-mode="compress"]').click(); null`);
    await tryIt();
    const first = await js(`previews.get(stageSelected).path`);
    await js(`addPaths([${JSON.stringify(SECOND)}]); null`);
    await waitFor(`document.querySelectorAll('#strip .strip-item').length===2`);
    await js(`document.querySelectorAll('#strip .strip-item')[1].click(); null`);
    await tryIt();
    check('an earlier preview is still there after another', fs.existsSync(first) && (await js(`previews.size`)) === 2);

    // Noise as PNG can't reach 100 KB; the app has to say so.
    await pick('run-limit', '100');
    await sleep(600);
    await js(`document.getElementById('btn-start').click(); null`);
    await waitFor(`document.getElementById('run-dock').dataset.state==='done'`);
    check('the run replaces previews with real results', (await js(`previews.size`)) === 0 && (await text('stage-tag-after')) === 'After');
    check('a missed size limit is reported', /1 still over 100 KB/.test(await text('dock-sub')), await text('dock-sub'));

    await pick('run-final', 'jpeg');
    await sleep(600);
    check('Save as is saved', store.get('caesium.format') === 'jpeg', store.get('caesium.format'));
    await js(`document.getElementById('btn-start').click(); null`);
    await sleep(300);
    await waitFor(`document.getElementById('run-dock').dataset.state==='done'`);
    check('JPEG meets the limit that PNG missed', /Saved to/.test(await text('dock-sub')), await text('dock-sub'));

    console.log('\npaste');
    const before = await clipboard.readText().catch(() => '');
    const image = nativeImage.createFromBuffer(makePng(120, 90, 3));
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(image.toPNG())], { type: 'image/png' }) })]);
    await js(`document.body.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData: new DataTransfer() })); null`);
    await waitFor(`queue.length===3`, 10000);
    check('a pasted screenshot joins the queue', true);
    await js(`document.body.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData: new DataTransfer() })); null`);
    await waitFor(`queue.length===4`, 10000);
    check('pasting twice quickly keeps both', true);
    if (before) await clipboard.writeText(before); else clipboard.clear();
    check('it was saved as a PNG', fs.readdirSync(path.join(PROFILE, 'pasted')).length === 2);
  } catch (e) {
    failed++;
    console.log(`  FAIL  ${e.message}`);
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  app.exit(failed ? 1 : 0);
});
