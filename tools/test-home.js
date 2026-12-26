'use strict';

// Home, presets, history and the options around a run, with the real
// compressor: tasks, resize, skipping, file dates and using a run again.
//
//   npx electron tools/test-home.js

const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow } = require('electron');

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
fs.writeFileSync(path.join(INPUT, 'two.png'), makePng(2400, 1200, 2));
const OLD = new Date('2020-05-06T07:08:09Z');
fs.utimesSync(path.join(INPUT, 'two.png'), OLD, OLD);
const { readImageSize } = require('../src/main/imagesize');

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

const page = () => js(`document.querySelector('.page.active').id`);
const click = (sel) => js(`document.querySelector(${JSON.stringify(sel)}).click(); null`);
const run = async () => {
  await click('#btn-start');
  await waitFor('pipelineRunning', 5000);
  await waitFor(`!pipelineRunning && document.getElementById('run-dock').dataset.state==='done'`);
  await sleep(300);
};

app.whenReady().then(async () => {
  try {
    await sleep(1500);
    await js(`document.getElementById('setup-overlay').style.display='none'; null`);

    console.log('\nhome');
    check('opens on Home', (await page()) === 'page-home', await page());
    check('six tasks to start from', (await js(`document.querySelectorAll('#task-list .task').length`)) === 6);
    check('each task has a moving demo', (await js(`[...document.querySelectorAll('#task-list .demo')].filter(d => d.getAnimations({ subtree: true }).length).length`)) === 6);
    check('and every demo picture loads', await js(`Promise.all([...document.querySelectorAll('.demo img')].map(i => i.decode().then(() => true, () => false))).then(r => r.length > 5 && r.every(Boolean))`));
    check('says so when there are no runs', !(await js(`document.getElementById('home-empty').classList.contains('hidden')`)));
    await js(`[...document.querySelectorAll('#task-list .task-go')].find(b => /website/.test(b.textContent)).click(); null`);
    await waitFor(`document.getElementById('page-dashboard').classList.contains('active')`);
    const s = require('../src/main/settings').getSettings();
    check('a task sets up the run', s.pipelineMode === 'compress' && s.caesiumFormat === 'webp' && s.caesiumLongEdge === 1920, JSON.stringify(s.caesiumFormat));
    check('the preset picker names it', /website/.test(await js(`document.getElementById('run-preset').selectedOptions[0].textContent`)));

    console.log('\noptions');
    await click('#nav-home');
    await js(`addPaths([${JSON.stringify(INPUT)}]); null`);
    await waitFor(`scannedImages.length===2`);
    check('adding files goes to Enhance', (await page()) === 'page-dashboard');
    await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); null`);
    await waitFor(`/two/.test(stageSelected) && document.getElementById('stage-after').naturalWidth===2400`);
    check('arrow keys move between images', true);
    check('shows the size after resizing', /1,920 × 960/.test(await text('stage-size')), await text('stage-size'));
    await js(`skipImage(scannedImages[0].path); null`);
    await waitFor(`scannedImages.length===1`);
    check('a skipped image is counted', /1 skipped/.test(await text('skip-text')));
    await js(`document.getElementById('set-keep-dates').click(); null`);
    await sleep(500);
    await run();
    const out = path.join(PROFILE, 'documents', 'Clarix', 'compressed');
    const files = fs.readdirSync(out).filter(f => !f.startsWith('.'));
    check('only the image that was kept is processed', files.join() === 'two.webp', files.join());
    const size = await readImageSize(path.join(out, 'two.webp'));
    check('resized to the longest side', size.width === 1920 && size.height === 960, JSON.stringify(size));
    check('keeps the original date', Math.abs(fs.statSync(path.join(out, 'two.webp')).mtimeMs - OLD.getTime()) < 2000);
    await click('#btn-unskip');
    await waitFor(`scannedImages.length===2`);
    check('skipped images can be put back', true);

    console.log('\npresets');
    await pick('run-edge', '1280');
    await sleep(500);
    check('changing a value makes it Custom', (await js(`document.getElementById('run-preset').value`)) === '');
    await click('#btn-save-preset');
    await js(`document.getElementById('preset-name').value='<b>Shop</b>'; document.getElementById('preset-form').requestSubmit(); null`);
    await waitFor(`document.querySelectorAll('#preset-list .task').length===1`);
    check('a saved preset is on Home, as plain text', (await js(`document.querySelector('#preset-list .task-name').textContent`)) === '<b>Shop</b>');
    check('and is stored', store.get('app.presets')[0].settings.caesiumLongEdge === 1280);

    console.log('\nhistory');
    await click('#nav-history');
    check('the run is listed', (await js(`document.querySelectorAll('#history-list .recent-item').length`)) === 1);
    check('totals count it', (await text('total-images')) === '1', await text('total-images'));
    await js(`(()=>{const e=document.getElementById('history-search');e.value='zzz';e.dispatchEvent(new Event('input'))})()`);
    check('search filters', (await js(`document.querySelectorAll('#history-list .recent-item').length`)) === 0);
    await js(`(()=>{const e=document.getElementById('history-search');e.value='';e.dispatchEvent(new Event('input'))})()`);
    await js(`clearQueue(); null`);
    await js(`[...document.querySelectorAll('#history-list button')].find(b => b.textContent==='Use again').click(); null`);
    await waitFor(`scannedImages.length===2`);
    check('Use again brings back images and settings', store.get('caesium.longEdge') === 1920, store.get('caesium.longEdge'));
    await click('#history-list .queue-item-remove');
    await waitFor(`document.querySelectorAll('#history-list .recent-item').length===0`, 5000);
    check('one run can be removed', store.get('app.runHistory').length === 0);
    await click('#preset-list .queue-item-remove');
    await waitFor(`document.querySelectorAll('#preset-list .task').length===0`, 5000);
    check('a preset can be deleted', store.get('app.presets').length === 0);
  } catch (e) {
    failed++;
    console.log(`  FAIL  ${e.message}`);
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  app.exit(failed ? 1 : 0);
});
