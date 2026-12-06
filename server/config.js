import 'dotenv/config';
import crypto from 'node:crypto';

const env = process.env;
const production = env.NODE_ENV === 'production';

function secret(name) {
  const v = env[name];
  if (v && v.length >= 32 && !v.startsWith('troque')) return v;
  throw new Error(`Defina ${name} no arquivo .env com pelo menos 32 caracteres (execute: npm run setup).`);
}

export const config = {
  production,
  port: Number(env.PORT) || 3000,
  jwtSecret: secret('JWT_SECRET'),
  encryptionKey: crypto.createHash('sha256').update(secret('ENCRYPTION_KEY')).digest(),
  cookieSecure: env.COOKIE_SECURE === 'true',
  trustProxy: Number(env.TRUST_PROXY) || 0,
  db: {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT) || 3306,
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'qrcode_generator',
    // MySQL 8 (caching_sha2_password) exige isto sem TLS; só é seguro quando o banco está na própria máquina.
    ssl: env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
    allowPublicKeyRetrieval: ['127.0.0.1', 'localhost', '::1'].includes(env.DB_HOST || '127.0.0.1') || env.DB_ALLOW_PUBLIC_KEY === 'true',
  },
};
