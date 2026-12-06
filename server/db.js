import fs from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { config } from './config.js';

export const pool = mysql.createPool({
  ...config.db,
  connectionLimit: Number(process.env.DB_POOL) || (process.env.VERCEL ? 3 : 10),
  enableKeepAlive: true,
  charset: 'utf8mb4',
  timezone: 'Z',
});
// Datas sempre em UTC, para o navegador converter corretamente.
pool.pool.on('connection', (c) => c.query("SET time_zone = '+00:00'"));

export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/** Cria as tabelas (idempotente). */
export async function migrate() {
  const sql = await fs.readFile(new URL('../database/schema.sql', import.meta.url), 'utf8');
  for (const statement of sql.split(';').map((s) => s.trim()).filter(Boolean)) {
    await pool.query(statement);
  }
}
