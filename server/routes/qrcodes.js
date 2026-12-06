import { Router } from 'express';
import { query, pool } from '../db.js';
import { encrypt, decrypt } from '../crypto.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { fail } from '../validators.js';
import { TYPES, validateContent, buildPayload } from '../../public/js/shared/content.js';
import { sanitizeDesign, readabilityProblem } from '../../public/js/shared/design.js';

const MAX_PER_USER = 500;

function parseBody(body = {}) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const type = String(body.type || '');
  const { data, errors } = validateContent(type, body.content);
  if (!name || name.length > 120) errors.name = 'Dê um nome ao QR Code (até 120 caracteres).';
  const design = sanitizeDesign(body.design);
  const problem = readabilityProblem(design);
  if (problem) errors.design = problem;
  fail(errors);
  if (new TextEncoder().encode(buildPayload(type, data)).length > 1800) {
    throw new HttpError(422, 'Conteúdo longo demais para um QR Code legível.');
  }
  return { name, type, data, design };
}

const toJson = (r) => ({
  id: r.id, name: r.name, type: r.type,
  content: decrypt(r.content_enc), design: sanitizeDesign(JSON.parse(r.design)),
  createdAt: r.created_at, updatedAt: r.updated_at,
});

// Toda consulta filtra por user_id: um usuário nunca acessa dados de outro.
async function findOwned(req) {
  const id = /^\d{1,18}$/.test(req.params.id) ? req.params.id : 0;
  const [row] = await query('SELECT * FROM qr_codes WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!row) throw new HttpError(404, 'QR Code não encontrado.');
  return row;
}

export function qrRouter() {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 10000);
    const limit = 12;
    const where = ['user_id = ?'];
    const params = [req.user.id];
    const search = String(req.query.search || '').trim().slice(0, 120);
    if (search) {
      where.push('name LIKE ?');
      params.push(`%${search.replace(/[\\%_]/g, '\\$&')}%`);
    }
    if (Object.hasOwn(TYPES, String(req.query.type))) {
      where.push('type = ?');
      params.push(String(req.query.type));
    }
    const order = { recent: 'created_at DESC, id DESC', oldest: 'created_at ASC, id ASC', name: 'name ASC, id ASC' };
    const orderBy = Object.hasOwn(order, String(req.query.sort)) ? order[req.query.sort] : order.recent;
    const clause = where.join(' AND ');
    const [{ total }] = await query(`SELECT COUNT(*) AS total FROM qr_codes WHERE ${clause}`, params);
    // LIMIT/OFFSET são inteiros calculados acima (não vêm direto do usuário)
    const [rows] = await pool.query(`SELECT * FROM qr_codes WHERE ${clause} ORDER BY ${orderBy} LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);
    res.json({ items: rows.map(toJson), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  });

  router.get('/:id', async (req, res) => res.json({ item: toJson(await findOwned(req)) }));

  router.post('/', async (req, res) => {
    const q = parseBody(req.body);
    const [{ total }] = await query('SELECT COUNT(*) AS total FROM qr_codes WHERE user_id = ?', [req.user.id]);
    if (total >= MAX_PER_USER) throw new HttpError(409, `Limite de ${MAX_PER_USER} QR Codes atingido. Exclua alguns do histórico.`);
    const result = await query(
      'INSERT INTO qr_codes (user_id, name, type, content_enc, design) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, q.name, q.type, encrypt(q.data), JSON.stringify(q.design)],
    );
    req.params.id = String(result.insertId);
    res.status(201).json({ item: toJson(await findOwned(req)) });
  });

  router.put('/:id', async (req, res) => {
    const row = await findOwned(req);
    const q = parseBody(req.body);
    await query(
      'UPDATE qr_codes SET name = ?, type = ?, content_enc = ?, design = ? WHERE id = ? AND user_id = ?',
      [q.name, q.type, encrypt(q.data), JSON.stringify(q.design), row.id, req.user.id],
    );
    res.json({ item: toJson(await findOwned(req)) });
  });

  router.delete('/:id', async (req, res) => {
    const row = await findOwned(req);
    await query('DELETE FROM qr_codes WHERE id = ? AND user_id = ?', [row.id, req.user.id]);
    res.status(204).end();
  });

  return router;
}
