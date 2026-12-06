// Tipos de conteúdo, validação e montagem do texto codificado no QR Code.
// Este módulo é usado pelo navegador E pelo servidor (uma única fonte de verdade).

const f = (name, label, extra = {}) => ({ name, label, type: 'text', max: 200, required: false, ...extra });

export const TYPES = {
  url: { label: 'Link / URL', icon: 'link-45deg', fields: [
    f('url', 'Endereço do site', { required: true, max: 1800, placeholder: 'https://www.exemplo.com.br' }),
  ] },
  text: { label: 'Texto', icon: 'textarea-t', fields: [
    f('text', 'Texto', { type: 'textarea', required: true, max: 1000, placeholder: 'Escreva sua mensagem' }),
  ] },
  wifi: { label: 'Wi-Fi', icon: 'wifi', fields: [
    f('ssid', 'Nome da rede (SSID)', { required: true, max: 32 }),
    f('security', 'Tipo de segurança', { type: 'select', options: [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP'], ['nopass', 'Rede aberta (sem senha)']] }),
    f('password', 'Senha', { max: 63 }),
    f('hidden', 'Rede oculta', { type: 'checkbox' }),
  ] },
  phone: { label: 'Telefone', icon: 'telephone', fields: [
    f('phone', 'Número com DDD', { type: 'tel', required: true, max: 25, placeholder: '+55 85 99999-9999' }),
  ] },
  whatsapp: { label: 'WhatsApp', icon: 'whatsapp', fields: [
    f('phone', 'Número com código do país e DDD', { type: 'tel', required: true, max: 25, placeholder: '+55 85 99999-9999' }),
    f('message', 'Mensagem automática', { type: 'textarea', max: 500 }),
  ] },
  email: { label: 'E-mail', icon: 'envelope', fields: [
    f('to', 'Destinatário', { type: 'email', required: true, max: 190, placeholder: 'contato@exemplo.com' }),
    f('subject', 'Assunto', { max: 150 }),
    f('body', 'Mensagem', { type: 'textarea', max: 600 }),
  ] },
  geo: { label: 'Localização', icon: 'geo-alt', fields: [
    f('lat', 'Latitude', { required: true, max: 20, placeholder: '-3.731862', col: 6 }),
    f('lng', 'Longitude', { required: true, max: 20, placeholder: '-38.526669', col: 6 }),
    f('format', 'Abrir com', { type: 'select', options: [['maps', 'Google Maps (funciona em qualquer celular)'], ['geo', 'Aplicativo de mapas padrão (geo:)']] }),
  ] },
  vcard: { label: 'vCard', icon: 'person-vcard', fields: [
    f('firstName', 'Nome', { required: true, max: 60, col: 6 }),
    f('lastName', 'Sobrenome', { max: 60, col: 6 }),
    f('phone', 'Telefone', { type: 'tel', max: 25, col: 6 }),
    f('email', 'E-mail', { type: 'email', max: 190, col: 6 }),
    f('company', 'Empresa', { max: 80, col: 6 }),
    f('title', 'Cargo', { max: 80, col: 6 }),
    f('website', 'Site', { max: 200 }),
    f('address', 'Endereço', { max: 200 }),
    f('note', 'Observação', { type: 'textarea', max: 250 }),
  ] },
  sms: { label: 'SMS', icon: 'chat-dots', fields: [
    f('phone', 'Número com DDD', { type: 'tel', required: true, max: 25, placeholder: '+55 85 99999-9999' }),
    f('message', 'Mensagem', { type: 'textarea', max: 300 }),
  ] },
};

const EMAIL_RE = /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[^\s@<>()",;:\\]{2,}$/;
export const isEmail = (v) => typeof v === 'string' && v.length <= 190 && EMAIL_RE.test(v);

const phoneDigits = (v) => v.replace(/[\s().-]/g, '');
const isPhone = (v) => /^\+?\d{3,15}$/.test(phoneDigits(v));

export function normalizeUrl(value) {
  const raw = value.trim();
  if (/\s/.test(raw)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withScheme);
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    if (!u.hostname.includes('.') && u.hostname !== 'localhost') return null;
    return withScheme;
  } catch { return null; }
}

/** Retorna { data, errors }. `data` contém apenas os campos conhecidos, já limpos. */
export function validateContent(type, input = {}) {
  const def = Object.hasOwn(TYPES, type) ? TYPES[type] : null;
  if (!def) return { data: {}, errors: { type: 'Tipo de QR Code inválido.' } };
  const data = {};
  const errors = {};
  for (const field of def.fields) {
    const raw = input?.[field.name];
    if (field.type === 'checkbox') { data[field.name] = raw === true || raw === 'true' || raw === 'on'; continue; }
    if (field.type === 'select') {
      data[field.name] = field.options.some(([v]) => v === raw) ? raw : field.options[0][0];
      continue;
    }
    let v = typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '';
    if (field.name !== 'password' && field.name !== 'ssid') v = v.trim();
    data[field.name] = v;
    if (field.required && !v.trim()) errors[field.name] = 'Campo obrigatório.';
    else if (v.length > field.max) errors[field.name] = `Máximo de ${field.max} caracteres.`;
  }
  const check = (name, ok, message) => { if (data[name] && !errors[name] && !ok(data[name])) errors[name] = message; };

  if (type === 'url') check('url', (v) => normalizeUrl(v), 'Informe um endereço válido (http ou https).');
  if (['phone', 'whatsapp', 'sms'].includes(type)) check('phone', isPhone, 'Telefone inválido. Use apenas números, com DDD.');
  if (type === 'whatsapp') check('phone', (v) => phoneDigits(v).replace('+', '').length >= 10, 'Inclua o código do país e o DDD (ex.: 55 85…).');
  if (type === 'email') check('to', isEmail, 'E-mail inválido.');
  if (type === 'vcard') {
    check('email', isEmail, 'E-mail inválido.');
    check('phone', isPhone, 'Telefone inválido.');
    check('website', (v) => normalizeUrl(v), 'Endereço de site inválido.');
  }
  if (type === 'geo') {
    const num = (limit) => (v) => /^-?\d+([.,]\d+)?$/.test(v) && Math.abs(Number(v.replace(',', '.'))) <= limit;
    check('lat', num(90), 'Latitude deve estar entre -90 e 90.');
    check('lng', num(180), 'Longitude deve estar entre -180 e 180.');
  }
  if (type === 'wifi') {
    if (data.security === 'nopass') data.password = '';
    else if (!data.password) errors.password = 'Informe a senha ou escolha "Rede aberta".';
    else if (data.security === 'WPA' && data.password.length < 8) errors.password = 'Senhas WPA têm no mínimo 8 caracteres.';
  }
  return { data, errors };
}

const escWifi = (v) => v.replace(/([\\;,:"])/g, '\\$1');
const escVcard = (v) => v.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([;,])/g, '\\$1');

/** Monta a string codificada no QR. Espera dados já validados por validateContent. */
export function buildPayload(type, d) {
  switch (type) {
    case 'url': return normalizeUrl(d.url);
    case 'text': return d.text;
    case 'wifi': return `WIFI:T:${d.security};S:${escWifi(d.ssid)};${d.security === 'nopass' ? '' : `P:${escWifi(d.password)};`}${d.hidden ? 'H:true;' : ''};`;
    case 'phone': return `tel:${phoneDigits(d.phone)}`;
    case 'whatsapp': return `https://wa.me/${phoneDigits(d.phone).replace('+', '')}${d.message ? `?text=${encodeURIComponent(d.message)}` : ''}`;
    case 'email': {
      const q = [['subject', d.subject], ['body', d.body]].filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
      return `mailto:${d.to}${q ? `?${q}` : ''}`;
    }
    case 'geo': {
      const lat = d.lat.replace(',', '.'); const lng = d.lng.replace(',', '.');
      return d.format === 'geo' ? `geo:${lat},${lng}` : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    }
    case 'vcard': return [
      'BEGIN:VCARD', 'VERSION:3.0',
      `N:${escVcard(d.lastName)};${escVcard(d.firstName)};;;`,
      `FN:${escVcard([d.firstName, d.lastName].filter(Boolean).join(' '))}`,
      d.company && `ORG:${escVcard(d.company)}`,
      d.title && `TITLE:${escVcard(d.title)}`,
      d.phone && `TEL;TYPE=CELL:${phoneDigits(d.phone)}`,
      d.email && `EMAIL:${d.email}`,
      d.website && `URL:${normalizeUrl(d.website)}`,
      d.address && `ADR:;;${escVcard(d.address)};;;;`,
      d.note && `NOTE:${escVcard(d.note)}`,
      'END:VCARD',
    ].filter(Boolean).join('\r\n');
    case 'sms': return `SMSTO:${phoneDigits(d.phone)}:${d.message}`;
    default: throw new Error('Tipo desconhecido');
  }
}
