import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { query } from './db.js';
import { csrfGuard } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { authRouter } from './routes/auth.js';
import { accountRouter } from './routes/account.js';
import { qrRouter } from './routes/qrcodes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createApp() {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'blob:'],
        'connect-src': ["'self'"],
        'upgrade-insecure-requests': config.cookieSecure ? [] : null,
      },
    },
    hsts: config.cookieSecure,
  }));

  app.use(express.static(path.join(root, 'public')));

  const api = express.Router();
  api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use(cookieParser(), express.json({ limit: '1mb' }), csrfGuard);
  api.get('/health', async (req, res) => { await query('SELECT 1'); res.json({ status: 'ok' }); });
  api.use('/auth', authRouter());
  api.use('/account', accountRouter());
  api.use('/qrcodes', qrRouter());
  api.use(notFound);
  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
