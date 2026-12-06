import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { query } from '../db.js';
import { decrypt } from '../crypto.js';
import { HttpError } from '../middleware/errors.js';
import { requireAuth, startSession, endSession } from '../middleware/auth.js';
import { fail, checkName, checkEmail, checkNewPassword, sanitizePreferences, publicUser } from '../validators.js';

async function confirmPassword(user, password, field) {
  if (!(await bcrypt.compare(String(password || ''), user.password_hash))) {
    throw new HttpError(422, 'Senha atual incorreta.', { [field]: 'Senha incorreta.' });
  }
}

export function accountRouter() {
  const router = Router();
  router.use(requireAuth);
  const sensitive = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
    message: { error: 'Muitas tentativas. Aguarde alguns minutos.' },
  });
  const reload = async (id) => (await query('SELECT * FROM users WHERE id = ?', [id]))[0];

  router.put('/profile', sensitive, async (req, res) => {
    const errors = {};
    const name = checkName(req.body?.name, errors);
    const email = checkEmail(req.body?.email, errors);
    fail(errors);
    if (email !== req.user.email) await confirmPassword(req.user, req.body?.currentPassword, 'currentPassword');
    try {
      await query('UPDATE users SET name = ?, email = ? WHERE id = ?', [name, email, req.user.id]);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Este e-mail já está em uso.', { email: 'E-mail já em uso.' });
      throw e;
    }
    res.json({ user: publicUser(await reload(req.user.id)) });
  });

  router.put('/preferences', async (req, res) => {
    const preferences = sanitizePreferences(req.body);
    await query('UPDATE users SET preferences = ? WHERE id = ?', [JSON.stringify(preferences), req.user.id]);
    res.json({ user: publicUser(await reload(req.user.id)) });
  });

  // Trocar a senha encerra as sessões dos outros dispositivos.
  router.put('/password', sensitive, async (req, res) => {
    await confirmPassword(req.user, req.body?.currentPassword, 'currentPassword');
    const errors = {};
    const password = checkNewPassword(req.body?.newPassword, errors, 'newPassword');
    fail(errors);
    const hash = await bcrypt.hash(password, 12);
    await query('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [hash, req.user.id]);
    startSession(res, await reload(req.user.id));
    res.status(204).end();
  });

  router.post('/logout-all', async (req, res) => {
    await query('UPDATE users SET token_version = token_version + 1 WHERE id = ?', [req.user.id]);
    endSession(res);
    res.status(204).end();
  });

  router.get('/export', async (req, res) => {
    const rows = await query('SELECT * FROM qr_codes WHERE user_id = ? ORDER BY id', [req.user.id]);
    res.attachment('meus-dados-qrcode.json').json({
      user: publicUser(req.user),
      qrcodes: rows.map((r) => ({
        name: r.name, type: r.type, content: decrypt(r.content_enc), design: JSON.parse(r.design), createdAt: r.created_at,
      })),
    });
  });

  router.delete('/', sensitive, async (req, res) => {
    await confirmPassword(req.user, req.body?.password, 'password');
    await query('DELETE FROM users WHERE id = ?', [req.user.id]); // QR Codes saem em cascata
    endSession(res);
    res.status(204).end();
  });

  return router;
}
