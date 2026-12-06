import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { query } from '../db.js';
import { HttpError } from '../middleware/errors.js';
import { startSession, endSession, currentUser } from '../middleware/auth.js';
import { fail, checkName, checkEmail, checkNewPassword, publicUser } from '../validators.js';

// Hash usado quando o e-mail não existe, para o tempo de resposta não revelar contas.
const DUMMY_HASH = bcrypt.hashSync('conta-inexistente', 12);

export function authRouter() {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
    message: { error: 'Muitas tentativas. Aguarde alguns minutos.' },
  });

  router.post('/register', limiter, async (req, res) => {
    const errors = {};
    const name = checkName(req.body?.name, errors);
    const email = checkEmail(req.body?.email, errors);
    const password = checkNewPassword(req.body?.password, errors);
    fail(errors);
    const hash = await bcrypt.hash(password, 12);
    let result;
    try {
      result = await query('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [name, email, hash]);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Este e-mail já está cadastrado.', { email: 'E-mail já cadastrado.' });
      throw e;
    }
    const [user] = await query('SELECT * FROM users WHERE id = ?', [result.insertId]);
    startSession(res, user);
    res.status(201).json({ user: publicUser(user) });
  });

  router.post('/login', limiter, async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const [user] = await query('SELECT * FROM users WHERE email = ?', [email]);
    const ok = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, 'E-mail ou senha incorretos.');
    startSession(res, user);
    res.json({ user: publicUser(user) });
  });

  router.post('/logout', (req, res) => {
    endSession(res);
    res.status(204).end();
  });

  router.get('/me', async (req, res) => {
    const user = await currentUser(req);
    res.json({ user: user ? publicUser(user) : null });
  });

  return router;
}
