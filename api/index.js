// Ponto de entrada na Vercel: toda requisição para /api/* chega aqui.
import { createApp } from '../server/app.js';
import { migrate } from '../server/db.js';

const app = createApp();
let ready = null;

export default async function handler(req, res) {
  try {
    ready ||= migrate(); // cria as tabelas na primeira requisição (idempotente)
    await ready;
  } catch (e) {
    ready = null;
    console.error('Falha ao conectar ao banco:', e.code || e.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: 'Banco de dados indisponível. Verifique as variáveis de ambiente.' }));
  }
  return app(req, res);
}
