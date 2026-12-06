// Testes de integração da API. Precisam do MySQL configurado no .env (use um banco de testes se preferir).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

const { createApp } = await import('../server/app.js');
const { migrate, pool, query } = await import('../server/db.js');

let server, base;
const emails = [`a${Date.now()}@teste.local`, `b${Date.now()}@teste.local`];

before(async () => {
  await migrate();
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  await query('DELETE FROM users WHERE email LIKE ? OR email LIKE ?', [emails[0], emails[1]]);
  server.close();
  server.closeAllConnections();
  await pool.end();
});

function client() {
  let cookie = '';
  return async (path, { method = 'GET', body, headers = { 'X-Requested-With': 'qr-app' } } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...headers, cookie, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body && JSON.stringify(body),
    });
    const set = res.headers.getSetCookie()[0];
    if (set) cookie = set.split(';')[0];
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, cookie: set };
  };
}

const ana = client();
const bia = client();
const wifi = { name: 'Wi-Fi 100%', type: 'wifi', content: { ssid: 'Casa', security: 'WPA', password: 'segredo123' }, design: {} };

test('cadastro, validação e sessão', async () => {
  assert.equal((await ana('/auth/register', { method: 'POST', body: { name: 'A', email: 'x', password: '1' } })).status, 422);
  const ok = await ana('/auth/register', { method: 'POST', body: { name: 'Ana', email: emails[0], password: 'senha1234' } });
  assert.equal(ok.status, 201);
  assert.match(ok.cookie, /HttpOnly/i);
  assert.match(ok.cookie, /SameSite=Strict/i);
  assert.equal(ok.body.user.password_hash, undefined);
  assert.equal((await bia('/auth/register', { method: 'POST', body: { name: 'Ana', email: emails[0], password: 'senha1234' } })).status, 409);
  assert.equal((await bia('/auth/register', { method: 'POST', body: { name: 'Bia', email: emails[1], password: 'senha1234' } })).status, 201);
  assert.equal((await client()('/auth/login', { method: 'POST', body: { email: emails[0], password: 'errada123' } })).status, 401);
  assert.equal((await client()('/qrcodes')).status, 401);
});

test('bloqueia requisições sem o cabeçalho anti-CSRF', async () => {
  assert.equal((await ana('/qrcodes', { method: 'POST', body: wifi, headers: {} })).status, 403);
});

test('histórico: criar, cifrar, buscar, filtrar, editar, isolar e excluir', async () => {
  assert.equal((await ana('/qrcodes', { method: 'POST', body: { ...wifi, content: {} } })).status, 422);
  assert.equal((await ana('/qrcodes', { method: 'POST', body: { ...wifi, design: { fg: '#ffffff' } } })).status, 422);
  const created = await ana('/qrcodes', { method: 'POST', body: wifi });
  assert.equal(created.status, 201);
  const { id } = created.body.item;

  const [row] = await query('SELECT content_enc FROM qr_codes WHERE id = ?', [id]);
  assert.ok(!Buffer.from(row.content_enc, 'base64').includes('segredo123'));

  assert.equal((await ana('/qrcodes?search=100%25&type=wifi')).body.total, 1);
  assert.equal((await ana('/qrcodes?search=_nada')).body.total, 0);
  assert.equal((await ana('/qrcodes?type=url')).body.total, 0);

  assert.equal((await bia('/qrcodes')).body.total, 0);
  assert.equal((await bia(`/qrcodes/${id}`)).status, 404);
  assert.equal((await bia(`/qrcodes/${id}`, { method: 'PUT', body: wifi })).status, 404);
  assert.equal((await bia(`/qrcodes/${id}`, { method: 'DELETE' })).status, 404);

  const edited = await ana(`/qrcodes/${id}`, { method: 'PUT', body: { ...wifi, name: 'Novo nome' } });
  assert.equal(edited.body.item.name, 'Novo nome');
  assert.equal((await ana(`/qrcodes/${id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await ana(`/qrcodes/${id}`)).status, 404);
});

test('conta: perfil, preferências, senha, exportação e exclusão', async () => {
  assert.equal((await ana('/account/profile', { method: 'PUT', body: { name: 'Ana Maria', email: emails[0] } })).body.user.name, 'Ana Maria');
  const prefs = await ana('/account/preferences', { method: 'PUT', body: { downloadFormat: 'svg', pngSize: 99999 } });
  assert.equal(prefs.body.user.preferences.downloadFormat, 'svg');
  assert.equal(prefs.body.user.preferences.pngSize, 1024);

  const other = client();
  await other('/auth/login', { method: 'POST', body: { email: emails[0], password: 'senha1234' } });
  assert.equal((await ana('/account/password', { method: 'PUT', body: { currentPassword: 'x', newPassword: 'nova12345' } })).status, 422);
  assert.equal((await ana('/account/password', { method: 'PUT', body: { currentPassword: 'senha1234', newPassword: 'nova12345' } })).status, 204);
  assert.equal((await other('/qrcodes')).status, 401, 'outras sessões devem cair');
  assert.equal((await ana('/qrcodes')).status, 200);

  await ana('/qrcodes', { method: 'POST', body: wifi });
  assert.equal((await ana('/account/export')).body.qrcodes.length, 1);
  assert.equal((await ana('/account', { method: 'DELETE', body: { password: 'errada' } })).status, 422);
  assert.equal((await ana('/account', { method: 'DELETE', body: { password: 'nova12345' } })).status, 204);
  assert.equal((await ana('/auth/me')).body.user, null);

  assert.equal((await bia('/account/logout-all', { method: 'POST' })).status, 204);
  assert.equal((await bia('/auth/me')).body.user, null);
});
