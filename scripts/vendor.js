// Copia as bibliotecas de node_modules para public/vendor (arquivos estáticos servidos pela CDN da Vercel).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = (p) => path.join(root, 'node_modules', p);
const to = (p) => path.join(root, 'public', 'vendor', p);

function copy(src, dest) {
  if (!fs.existsSync(src)) return false;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return true;
}

const files = {
  'bootstrap.min.css': 'bootstrap/dist/css/bootstrap.min.css',
  'bootstrap.bundle.min.js': 'bootstrap/dist/js/bootstrap.bundle.min.js',
  'qrcode.mjs': 'qrcode-generator/dist/qrcode.mjs',
  'jspdf.umd.min.js': 'jspdf/dist/jspdf.umd.min.js',
  'svg2pdf.umd.min.js': 'svg2pdf.js/dist/svg2pdf.umd.min.js',
  'jsqr.js': 'jsqr/dist/jsQR.js',
  'icons/bootstrap-icons.min.css': 'bootstrap-icons/font/bootstrap-icons.min.css',
};
let missing = 0;
for (const [dest, src] of Object.entries(files)) if (!copy(from(src), to(dest))) missing++;

for (const f of fs.existsSync(from('bootstrap-icons/font/fonts')) ? fs.readdirSync(from('bootstrap-icons/font/fonts')) : []) {
  copy(from(`bootstrap-icons/font/fonts/${f}`), to(`icons/fonts/${f}`));
}
const fontDir = from('@fontsource/plus-jakarta-sans');
if (fs.existsSync(fontDir)) {
  for (const w of [400, 500, 700, 800]) copy(path.join(fontDir, `${w}.css`), to(`fonts/${w}.css`));
  for (const f of fs.readdirSync(path.join(fontDir, 'files'))) {
    if (/-(400|500|700|800)-normal\.woff2?$/.test(f)) copy(path.join(fontDir, 'files', f), to(`fonts/files/${f}`));
  }
}
if (missing) console.warn(`vendor: ${missing} arquivo(s) não encontrados. Rode "npm install" antes.`);
