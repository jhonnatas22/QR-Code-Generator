import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { query } from '../db.js';
import { HttpError } from './errors.js';

const COOKIE = 'qr_session';
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = () => ({ httpOnly: true, sameSite: 'strict', secure: config.cookieSecure, path: '/' });

export function startSession(res, user) {
  const token = jwt.sign({ sub: String(user.id), v: user.token_version }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: MAX_AGE });
}

export function endSession(res) {
  res.clearCookie(COOKIE, cookieOptions());
}

export async function currentUser(req) {
  const token = req.cookies?.[COOKIE];
  if (!token) return null;
  let payload;
  try { payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }); } catch { return null; }
  const [user] = await query('SELECT * FROM users WHERE id = ?', [payload.sub]);
  return user && user.token_version === payload.v ? user : null;
}

export async function requireAuth(req, res, next) {
  req.user = await currentUser(req);
  if (!req.user) throw new HttpError(401, 'Faça login para continuar.');
  next();
}

/** Proteção CSRF: requisições que alteram dados precisam de um cabeçalho que outros sites não conseguem enviar. */
export function csrfGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.get('X-Requested-With') === 'qr-app') return next();
  throw new HttpError(403, 'Requisição bloqueada.');
}
