// AES-256-GCM: o conteúdo dos QR Codes (senhas de Wi-Fi, contatos…) é gravado cifrado.
import crypto from 'node:crypto';
import { config } from './config.js';

export function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', config.encryptionKey, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

export function decrypt(text) {
  const buf = Buffer.from(text, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', config.encryptionKey, buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8'));
}
