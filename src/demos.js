'use strict';

// Short looping demos that show what an option does. Every picture is a real
// Clarix result and every number was measured on it (see src/demo/README.md).
// Only opacity, transform and clip-path move; the styles are in demos.css.

const DEMO_MARKUP = {
  photo: enlargeDemo('face', '160 px', '640 px'),
  drawing: enlargeDemo('ink', '160 px', '640 px'),
  both: enlargeDemo('face', '160 px', '640 px', '<span class="dm-tag dm-tag-c">File trimmed</span>'),
  website: `<div class="dm-page"><i class="dm-dots"></i><img class="dm-page-photo" src="demo/city.webp" alt=""/><b></b><b></b><b></b></div>${weights('1.3 MB', '118 KB')}`,
  email: `<div class="dm-mail"><i class="dm-mail-back"></i><img class="dm-mail-photo" src="demo/city.webp" alt=""/><i class="dm-mail-front"></i></div>${weights('1.3 MB', '430 KB')}`,
  space: `<img class="dm-space-photo" src="demo/city.webp" alt=""/><div class="dm-disk"><i></i></div>${weights('1.3 MB', '313 KB')}`,
  wallpaper: '<div class="dm-screen"><img src="demo/city.webp" alt=""/></div><i class="dm-stand"></i><span class="dm-tag dm-tag-b dm-late">3840 px</span>',
  how: '<div class="dm-drop"></div><img class="dm-how-photo" src="demo/face-small.jpg" alt=""/><img class="dm-how-done" src="demo/face-big.webp" alt=""/><span class="dm-start">Start</span><i class="dm-cursor"></i>',
};

function enlargeDemo(name, from, to, extra = '') {
  return `<div class="dm-grow"><img src="demo/${name}-small.jpg" alt=""/><img class="dm-sharp" src="demo/${name}-big.webp" alt=""/></div><i class="dm-line"></i>`
    + `<span class="dm-tag dm-tag-a">${from}</span><span class="dm-tag dm-tag-b">${to}</span>${extra}`;
}

function weights(from, to) {
  return `<span class="dm-tag dm-tag-a">${from}</span><span class="dm-tag dm-tag-b">${to}</span>`;
}

// The words beside a demo already say what it is, so it is hidden from readers.
function makeDemo(kind) {
  const el = document.createElement('span');
  el.className = `demo demo-${kind}`;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = DEMO_MARKUP[kind];
  return el;
}

// eslint sees one file at a time; renderer.js calls this.
// Swaps the demo in a slot, only when it really changes, so it isn't restarted.
// eslint-disable-next-line no-unused-vars
function showDemo(slot, kind) {
  if (slot.dataset.demo === kind) return;
  slot.dataset.demo = kind;
  slot.replaceChildren(makeDemo(kind));
}
