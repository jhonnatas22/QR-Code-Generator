// Download (PNG, SVG, PDF), cópia, compartilhamento, impressão e teste de leitura.
import { renderSvg } from './renderer.js';

export const svgDataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export const fileName = (name, ext) => `${(name || 'qrcode').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).toLowerCase() || 'qrcode'}.${ext}`;

async function toCanvas(text, design, size) {
  const { svg } = renderSvg(text, design, size);
  const img = new Image();
  img.src = svgDataUrl(svg);
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const draw = () => canvas.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, size, size);
  draw();
  if (design.logo) { await new Promise((r) => setTimeout(r, 60)); draw(); } // Safari carrega a imagem interna depois
  return canvas;
}

export async function pngBlob(text, design, size = 1024) {
  const canvas = await toCanvas(text, design, size);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao gerar PNG.'))), 'image/png'));
}

/** Lê o QR gerado com um decodificador real e confere se o texto é o mesmo. */
export async function verifyReadable(text, design) {
  const { size } = renderSvg(text, design);
  for (const scale of [6, 4, 8]) {
    const px = size * scale;
    const canvas = await toCanvas(text, design, px);
    const { data } = canvas.getContext('2d').getImageData(0, 0, px, px);
    const found = window.jsQR(data, px, px, { inversionAttempts: 'dontInvert' });
    // compara os bytes: é o que o leitor realmente extrai
    const expected = new TextEncoder().encode(text);
    if (found && found.binaryData.length === expected.length && expected.every((b, i) => b === found.binaryData[i])) return true;
  }
  return false;
}

export function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

async function pdfBlob(name, text, design) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-9999px;top:0';
  holder.innerHTML = renderSvg(text, design).svg;
  document.body.append(holder);
  try {
    await pdf.svg(holder.firstElementChild, { x: 45, y: 40, width: 120, height: 120 }); // vetorial
  } finally { holder.remove(); }
  pdf.setFontSize(16);
  // fontes padrão do PDF só cobrem Latin-1
  pdf.text((name || 'QR Code').replace(/[^\x20-\xff]/g, '').slice(0, 60), 105, 175, { align: 'center' });
  return pdf.output('blob');
}

export async function download(format, { name, text, design, pngSize = 1024 }) {
  let blob;
  if (format === 'svg') blob = new Blob([renderSvg(text, design, pngSize).svg], { type: 'image/svg+xml' });
  else if (format === 'pdf') blob = await pdfBlob(name, text, design);
  else blob = await pngBlob(text, design, pngSize);
  saveBlob(blob, fileName(name, format));
}

export async function copyImage(text, design) {
  if (!navigator.clipboard?.write || !window.ClipboardItem) {
    throw new Error('Seu navegador não permite copiar imagens aqui (é preciso HTTPS ou localhost). Use o download em PNG.');
  }
  // A Promise dentro do ClipboardItem mantém a permissão do clique no Safari.
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob(text, design, 1024) })]);
}

/** Retorna 'shared', 'copied' ou 'downloaded', conforme o suporte do navegador. */
export async function share({ name, text, design }) {
  const blob = await pngBlob(text, design, 1024);
  const file = new File([blob], fileName(name, 'png'), { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name || 'QR Code' }); } catch (e) { if (e.name !== 'AbortError') throw e; }
    return 'shared';
  }
  try { await copyImage(text, design); return 'copied'; } catch { saveBlob(blob, file.name); return 'downloaded'; }
}

export function print({ name, text, design }) {
  const area = document.getElementById('print-area');
  area.innerHTML = '';
  const title = document.createElement('h2');
  title.textContent = name || 'QR Code';
  const img = new Image();
  img.src = svgDataUrl(renderSvg(text, design).svg);
  area.append(img, title);
  img.decode().then(() => window.print());
}
