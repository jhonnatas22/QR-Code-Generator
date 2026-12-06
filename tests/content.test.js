import test from 'node:test';
import assert from 'node:assert/strict';
import { validateContent, buildPayload } from '../public/js/shared/content.js';
import { sanitizeDesign, readabilityProblem, TEMPLATES } from '../public/js/shared/design.js';

const payload = (type, input) => {
  const { data, errors } = validateContent(type, input);
  assert.deepEqual(errors, {});
  return buildPayload(type, data);
};

test('monta o conteúdo de cada tipo', () => {
  assert.equal(payload('url', { url: 'exemplo.com/a' }), 'https://exemplo.com/a');
  assert.equal(payload('text', { text: 'Olá' }), 'Olá');
  assert.equal(payload('wifi', { ssid: 'Casa;1', password: 'a:b"c12345', security: 'WPA' }), 'WIFI:T:WPA;S:Casa\\;1;P:a\\:b\\"c12345;;');
  assert.equal(payload('wifi', { ssid: String.raw`a\b`, security: 'nopass' }), String.raw`WIFI:T:nopass;S:a\\b;;`);
  assert.equal(payload('phone', { phone: '+55 (85) 99999-9999' }), 'tel:+5585999999999');
  assert.equal(payload('whatsapp', { phone: '+55 85 99999-9999', message: 'Oi tudo?' }), 'https://wa.me/5585999999999?text=Oi%20tudo%3F');
  assert.equal(payload('email', { to: 'a@b.com', subject: 'Um & dois' }), 'mailto:a@b.com?subject=Um%20%26%20dois');
  assert.equal(payload('geo', { lat: '-3,73', lng: '-38.52', format: 'geo' }), 'geo:-3.73,-38.52');
  assert.match(payload('vcard', { firstName: 'Ana', lastName: 'Sá', company: 'A, B' }), /FN:Ana Sá\r\nORG:A\\, B/);
  assert.equal(payload('sms', { phone: '85999999999', message: 'oi' }), 'SMSTO:85999999999:oi');
});

test('recusa dados inválidos', () => {
  const invalid = [
    ['url', { url: 'javascript://alert(1)' }], ['url', { url: 'não é url' }], ['text', { text: '  ' }],
    ['wifi', { ssid: 'x', security: 'WPA', password: '123' }], ['phone', { phone: 'abc' }],
    ['email', { to: 'sem-arroba' }], ['geo', { lat: '91', lng: '0' }], ['vcard', {}], ['xyz', {}],
  ];
  for (const [type, input] of invalid) assert.notDeepEqual(validateContent(type, input).errors, {}, `${type} ${JSON.stringify(input)}`);
});

test('design é higienizado e o contraste é verificado', () => {
  const d = sanitizeDesign({ fg: 'red"/><script>', dots: '__proto__', logo: 'data:image/svg+xml;base64,AAAA' });
  assert.deepEqual([d.fg, d.dots, d.logo], ['#111827', 'square', '']);
  assert.ok(readabilityProblem(sanitizeDesign({ fg: '#eeeeee' })));
  assert.ok(readabilityProblem(sanitizeDesign({ fg: '#ffffff', bg: '#000000' })));
  for (const t of Object.values(TEMPLATES)) assert.equal(readabilityProblem(sanitizeDesign(t.design)), null, t.label);
});
