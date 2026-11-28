import fs from 'node:fs';
import path from 'node:path';
const ROOT = 'C:/Users/RISHAV GARG/Projects/_hacks/gbgm-lite';
const src = fs.readFileSync(path.join(ROOT, 'src/inject.src.js'), 'utf8');
const fb = fs.readFileSync(path.join(ROOT, 'config/fb.json'), 'utf8').trim().replace(/\s+/g, ' ');
const read = (f) => fs.readFileSync(path.join(ROOT, 'design', f), 'utf8');
const popup = read('popup.html');
const open = read('overlay-open.html').replace(/<script[\s\S]*?<\/script>/gi, '');
const lock = read('overlay-lock.html').replace(/<script[\s\S]*?<\/script>/gi, '');
let out = src
  .replace("'__POPUP_HTML__'", JSON.stringify(popup))
  .replace("'__OPEN_HTML__'", JSON.stringify(open))
  .replace("'__LOCK_HTML__'", JSON.stringify(lock))
  .replace('__FB_CONFIG__', fb);
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'dist/gbgm-lite.js'), out);
console.log('built dist/gbgm-lite.js', out.length, 'bytes');
