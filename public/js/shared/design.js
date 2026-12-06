// Opções de personalização, modelos prontos e validação do design (navegador + servidor).

export const DOT_STYLES = { square: 'Quadrado', rounded: 'Arredondado', dots: 'Pontos', diamond: 'Losango', vertical: 'Barras', fluid: 'Fluido' };
export const EYE_FRAMES = { square: 'Quadrado', rounded: 'Arredondado', circle: 'Círculo', leaf: 'Folha' };
export const EYE_BALLS = { square: 'Quadrado', rounded: 'Arredondado', circle: 'Círculo', diamond: 'Losango' };
export const EC_LEVELS = { L: 'Baixa (7%)', M: 'Média (15%)', Q: 'Alta (25%)', H: 'Máxima (30%)' };

export const DEFAULT_DESIGN = Object.freeze({
  fg: '#111827', bg: '#ffffff', gradient: false, fg2: '#6d28d9', eyeColor: '',
  dots: 'square', eyeFrame: 'square', eyeBall: 'square', ec: 'M', logo: '', logoSize: 0.2,
});

export const TEMPLATES = {
  classic: { label: 'Clássico', design: {} },
  ocean: { label: 'Oceano', design: { fg: '#1d4ed8', gradient: true, fg2: '#0f766e', dots: 'rounded', eyeFrame: 'rounded', eyeBall: 'rounded' } },
  violet: { label: 'Violeta', design: { fg: '#2563eb', gradient: true, fg2: '#7c3aed', dots: 'fluid', eyeFrame: 'rounded', eyeBall: 'circle' } },
  bubbles: { label: 'Bolhas', design: { fg: '#4c1d95', dots: 'dots', eyeFrame: 'circle', eyeBall: 'circle' } },
  leaf: { label: 'Natureza', design: { fg: '#14532d', bg: '#f7fee7', dots: 'rounded', eyeFrame: 'leaf', eyeBall: 'rounded' } },
  sunset: { label: 'Pôr do sol', design: { fg: '#b91c1c', gradient: true, fg2: '#7e22ce', bg: '#fffbeb', dots: 'vertical', eyeFrame: 'rounded', eyeBall: 'rounded' } },
};

const HEX = /^#[0-9a-f]{6}$/i;
const LOGO = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;
export const MAX_LOGO_CHARS = 600_000;

/** Sempre devolve um design completo e seguro (valores inválidos voltam ao padrão). */
export function sanitizeDesign(input = {}) {
  const d = { ...DEFAULT_DESIGN };
  const pick = (key, ok) => { if (input && ok(input[key])) d[key] = input[key]; };
  const color = (v) => typeof v === 'string' && HEX.test(v);
  const key = (map) => (v) => typeof v === 'string' && Object.hasOwn(map, v);
  ['fg', 'bg', 'fg2'].forEach((k) => pick(k, color));
  pick('eyeColor', (v) => v === '' || color(v));
  pick('gradient', (v) => typeof v === 'boolean');
  pick('dots', key(DOT_STYLES));
  pick('eyeFrame', key(EYE_FRAMES));
  pick('eyeBall', key(EYE_BALLS));
  pick('ec', key(EC_LEVELS));
  pick('logo', (v) => typeof v === 'string' && v.length <= MAX_LOGO_CHARS && LOGO.test(v));
  pick('logoSize', (v) => typeof v === 'number' && v >= 0.1 && v <= 0.26);
  return d;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Garante contraste suficiente para leitura. Retorna mensagem de erro ou null. */
export function readabilityProblem(d) {
  const bg = luminance(d.bg);
  const colors = [d.fg, d.gradient ? d.fg2 : null, d.eyeColor || null].filter(Boolean);
  for (const c of colors) {
    const fg = luminance(c);
    if (fg >= bg) return 'O QR Code precisa ser mais escuro que o fundo para ser lido por todos os leitores.';
    if ((bg + 0.05) / (fg + 0.05) < 3) return 'Contraste insuficiente: escureça o QR Code ou clareie o fundo.';
  }
  return null;
}
