import { config } from './config.js';
import { createApp } from './app.js';
import { migrate, pool } from './db.js';

try {
  await migrate();
} catch (e) {
  console.error(`\nNão foi possível conectar ao MySQL (${e.code || e.message}).`);
  console.error('Confira se o MySQL está ligado, os dados do arquivo .env e execute: npm run setup\n');
  process.exit(1);
}

const server = createApp().listen(config.port, (err) => {
  if (err) throw err;
  console.log(`QR Code Generator rodando em http://localhost:${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => pool.end().then(() => process.exit(0)));
    server.closeAllConnections();
  });
}
