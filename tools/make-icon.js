'use strict';

// Draws the Lens icon (soft pixels on the left, clear on the right) and writes
// assets/icon.png, assets/icon.ico and src/logo.png.
//
//   npx electron tools/make-icon.js

const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, nativeImage } = require('electron');

app.commandLine.appendSwitch('force-device-scale-factor', '1');

const ROOT = path.join(__dirname, '..');
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="1024" height="1024">
  <rect width="128" height="128" rx="28" fill="#000"/>
  <path d="M64 24a40 40 0 0 1 0 80z" fill="#fff"/>
  <g fill="#fff">
    <path d="M46 30h16v17H46zM28 48h17v16H28zM46 65h16v17H46zM34 82h11v11H34z"/>
    <path d="M28 65h17v16H28z" opacity=".35"/><path d="M46 48h16v16H46z" opacity=".35"/><path d="M46 83h16v17H46z" opacity=".55"/>
  </g></svg>`;

// An .ico is a small directory followed by one PNG per size.
function toIco(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    head[e] = size % 256; head[e + 1] = size % 256;
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...pngs.map(p => p.data)]);
}

app.whenReady().then(async () => {
  try {
    const win = new BrowserWindow({ width: 200, height: 200, show: false });
    await win.loadURL('data:text/html,<meta charset="utf-8">');
    const url = await win.webContents.executeJavaScript(`new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 1024;
        c.getContext('2d').drawImage(img, 0, 0, 1024, 1024); resolve(c.toDataURL('image/png')); };
      img.onerror = () => reject(new Error('icon did not render'));
      img.src = 'data:image/svg+xml,' + encodeURIComponent(${JSON.stringify(SVG)});
    })`);
    const full = nativeImage.createFromDataURL(url);
    const at = (size) => full.resize({ width: size, height: size, quality: 'best' }).toPNG();
    fs.writeFileSync(path.join(ROOT, 'assets', 'icon.png'), full.toPNG());
    fs.writeFileSync(path.join(ROOT, 'src', 'logo.png'), at(256));
    fs.writeFileSync(path.join(ROOT, 'assets', 'icon.ico'), toIco([16, 24, 32, 48, 64, 128, 256].map(size => ({ size, data: at(size) }))));
    app.exit(0);
  } catch (err) {
    console.error(err.message);
    app.exit(1);
  }
});
