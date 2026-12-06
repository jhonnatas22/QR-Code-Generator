import { isEmail } from '../public/js/shared/content.js';
import { TEMPLATES } from '../public/js/shared/design.js';
import { HttpError } from './middleware/errors.js';

const str = (v) => (typeof v === 'string' ? v : '');

export function fail(fields) {
  if (Object.keys(fields).length) throw new HttpError(422, 'Verifique os campos destacados.', fields);
}

export function checkName(value, errors) {
  const name = str(value).trim();
  if (name.length < 2 || name.length > 80) errors.name = 'Informe um nome entre 2 e 80 caracteres.';
  return name;
}

export function checkEmail(value, errors) {
  const email = str(value).trim().toLowerCase();
  if (!isEmail(email)) errors.email = 'E-mail inválido.';
  return email;
}

export function checkNewPassword(value, errors, field = 'password') {
  const password = str(value);
  // bcrypt considera no máximo 72 bytes
  if (password.length < 8 || Buffer.byteLength(password) > 72) errors[field] = 'A senha deve ter de 8 a 72 caracteres.';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors[field] = 'Use letras e números na senha.';
  return password;
}

export const DEFAULT_PREFERENCES = Object.freeze({
  downloadFormat: 'png', pngSize: 1024, defaultTemplate: 'classic', autoSave: true, animations: true,
});

export function sanitizePreferences(input = {}) {
  const p = { ...DEFAULT_PREFERENCES };
  if (['png', 'svg', 'pdf'].includes(input?.downloadFormat)) p.downloadFormat = input.downloadFormat;
  if ([512, 1024, 2048].includes(input?.pngSize)) p.pngSize = input.pngSize;
  if (typeof input?.defaultTemplate === 'string' && Object.hasOwn(TEMPLATES, input.defaultTemplate)) p.defaultTemplate = input.defaultTemplate;
  for (const k of ['autoSave', 'animations']) if (typeof input?.[k] === 'boolean') p[k] = input[k];
  return p;
}

export function publicUser(u) {
  let prefs = {};
  try { prefs = JSON.parse(u.preferences || '{}'); } catch { /* usa o padrão */ }
  return { id: u.id, name: u.name, email: u.email, createdAt: u.created_at, preferences: sanitizePreferences(prefs) };
}
