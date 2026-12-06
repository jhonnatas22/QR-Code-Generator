// Cria o arquivo .env (com chaves aleatórias), o banco de dados e as tabelas.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

if (!fs.existsSync('.env')) {
  const random = () => crypto.randomBytes(32).toString('hex');
  const text = fs.readFileSync('.env.example', 'utf8')
    .replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${random()}`)
    .replace(/^ENCRYPTION_KEY=.*$/m, `ENCRYPTION_KEY=${random()}`);
  fs.writeFileSync('.env', text, { mode: 0o600 });
  console.log('Arquivo .env criado.');
}

try {
  const { config } = await import('../server/config.js');
  const { default: mysql } = await import('mysql2/promise');
  const { database, ...server } = config.db;
  if (!/^\w+$/.test(database)) throw new Error('DB_NAME deve conter apenas letras, números e _.');
  const conn = await mysql.createConnection(server);
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  } catch (e) {
    // Usuário sem permissão para criar bancos: segue se o banco já existir.
    if (e.code !== 'ER_DBACCESS_DENIED_ERROR') throw e;
  } finally {
    await conn.end();
  }
  const { migrate, pool } = await import('../server/db.js');
  await migrate();
  await pool.end();
  console.log(`Banco "${database}" pronto. Agora execute: npm start`);
} catch (e) {
  console.error(`\nFalha na configuração: ${e.message}`);
  console.error('Verifique se o MySQL está ligado e ajuste DB_USER / DB_PASSWORD no arquivo .env.\n');
  process.exit(1);
}
