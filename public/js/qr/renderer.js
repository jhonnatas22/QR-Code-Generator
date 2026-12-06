// Desenha o QR Code como SVG puro. O mesmo SVG alimenta a prévia, o PNG, o PDF e a impressão.
import { qrcode } from '/vendor/qrcode.mjs';

qrcode.stringToBytes = (s) => Array.from(new TextEncoder().encode(s)); // acentos e emojis

const QUIET = 4; // margem obrigatória, em módulos
const n2 = (v) => Math.round(v * 1000) / 1000;

function roundedRect(x, y, w, h, [tl, tr, br, bl]) {
  const arc = (r, ex, ey) => (r ? `A${n2(r)} ${n2(r)} 0 0 1 ${n2(ex)} ${n2(ey)}` : '');
  return `M${n2(x + tl)} ${n2(y)}H${n2(x + w - tr)}${arc(tr, x + w, y + tr)}V${n2(y + h - br)}${arc(br, x + w - br, y + h)}`
    + `H${n2(x + bl)}${arc(bl, x, y + h - bl)}V${n2(y + tl)}${arc(tl, x + tl, y)}Z`;
}
const circle = (cx, cy, r) => `M${n2(cx - r)} ${n2(cy)}a${r} ${r} 0 1 0 ${n2(2 * r)} 0a${r} ${r} 0 1 0 ${n2(-2 * r)} 0Z`;
const diamond = (cx, cy, r) => `M${n2(cx)} ${n2(cy - r)}L${n2(cx + r)} ${n2(cy)}L${n2(cx)} ${n2(cy + r)}L${n2(cx - r)} ${n2(cy)}Z`;

function modulePath(style, x, y, dark, r, c) {
  switch (style) {
    case 'dots': return circle(x + 0.5, y + 0.5, 0.45);
    case 'diamond': return diamond(x + 0.5, y + 0.5, 0.62);
    case 'rounded': return roundedRect(x, y, 1, 1, [0.35, 0.35, 0.35, 0.35]);
    case 'vertical': {
      const top = dark(r - 1, c) ? 0 : 0.4;
      const bottom = dark(r + 1, c) ? 0 : 0.4;
      return roundedRect(x + 0.1, y, 0.8, 1, [top, top, bottom, bottom]);
    }
    case 'fluid': { // arredonda só os cantos "soltos"
      const up = dark(r - 1, c), down = dark(r + 1, c), left = dark(r, c - 1), right = dark(r, c + 1);
      return roundedRect(x, y, 1, 1, [!up && !left, !up && !right, !down && !right, !down && !left].map((v) => (v ? 0.5 : 0)));
    }
    default: return `M${x} ${y}h1v1h-1Z`;
  }
}

const frameRadii = { square: [0, 0, 0, 0], rounded: [2, 2, 2, 2], circle: [3.5, 3.5, 3.5, 3.5], leaf: [3, 0, 3, 0] };

function eyePaths(x, y, design) {
  const outer = frameRadii[design.eyeFrame];
  const inner = outer.map((v) => Math.max(v - 1, 0));
  // contorno externo + furo interno (fill-rule evenodd)
  const frame = roundedRect(x, y, 7, 7, outer) + roundedRect(x + 1, y + 1, 5, 5, inner);
  const cx = x + 3.5, cy = y + 3.5;
  const ball = {
    square: () => `M${x + 2} ${y + 2}h3v3h-3Z`,
    rounded: () => roundedRect(x + 2, y + 2, 3, 3, [0.8, 0.8, 0.8, 0.8]),
    circle: () => circle(cx, cy, 1.5),
    diamond: () => diamond(cx, cy, 1.9),
  }[design.eyeBall]();
  return { frame, ball };
}

/** @returns {{svg: string, size: number, modules: number}} */
export function renderSvg(text, design, pixelSize = 1024) {
  const ec = design.logo ? 'H' : design.ec; // logotipo exige correção máxima
  const qr = qrcode(0, ec);
  qr.addData(text, 'Byte');
  try { qr.make(); } catch { throw new Error('Conteúdo longo demais para um QR Code. Reduza o texto.'); }
  const count = qr.getModuleCount();
  const size = count + QUIET * 2;
  const dark = (r, c) => r >= 0 && c >= 0 && r < count && c < count && qr.isDark(r, c);
  const inEye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= count - 7) || (r >= count - 7 && c < 7);

  // Área central reservada ao logotipo
  let hole = null;
  if (design.logo) {
    const side = count * design.logoSize;
    const pad = side + 1.2;
    hole = { side, pad, start: (size - pad) / 2 };
  }
  const covered = (r, c) => {
    if (!hole) return false;
    const cx = c + QUIET + 0.5, cy = r + QUIET + 0.5;
    return cx > hole.start && cx < hole.start + hole.pad && cy > hole.start && cy < hole.start + hole.pad;
  };

  let body = '';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (dark(r, c) && !inEye(r, c) && !covered(r, c)) body += modulePath(design.dots, c + QUIET, r + QUIET, dark, r, c);
    }
  }
  let frames = '', balls = '';
  for (const [x, y] of [[0, 0], [count - 7, 0], [0, count - 7]]) {
    const e = eyePaths(x + QUIET, y + QUIET, design);
    frames += e.frame;
    balls += e.ball;
  }

  const fill = design.gradient ? 'url(#qrg)' : design.fg;
  const eyeFill = design.eyeColor || fill;
  const defs = design.gradient
    ? `<defs><linearGradient id="qrg" gradientUnits="userSpaceOnUse" x1="${QUIET}" y1="${QUIET}" x2="${size - QUIET}" y2="${size - QUIET}">`
      + `<stop offset="0" stop-color="${design.fg}"/><stop offset="1" stop-color="${design.fg2}"/></linearGradient></defs>`
    : '';
  let logo = '';
  if (hole) {
    const pos = (size - hole.side) / 2;
    logo = `<rect x="${n2(hole.start)}" y="${n2(hole.start)}" width="${n2(hole.pad)}" height="${n2(hole.pad)}" rx="1" fill="${design.bg}"/>`
      + `<image href="${design.logo}" xlink:href="${design.logo}" x="${n2(pos)}" y="${n2(pos)}" width="${n2(hole.side)}" height="${n2(hole.side)}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${size} ${size}">`
    + `${defs}<rect width="${size}" height="${size}" fill="${design.bg}"/>`
    + `<path d="${body}" fill="${fill}"/><path d="${frames}" fill="${eyeFill}" fill-rule="evenodd"/><path d="${balls}" fill="${eyeFill}"/>${logo}</svg>`;
  return { svg, size, modules: count };
}
