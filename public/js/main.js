import { api } from './api.js';
import { state, $, $$, esc, icon, toast, prefs } from './ui.js';
import { homeView } from './views/home.js';
import { createView, clearDraft } from './views/create.js';
import { historyView } from './views/history.js';
import { settingsView } from './views/settings.js';
import { authView } from './views/auth.js';

const routes = {
  '': { title: 'Início', view: homeView },
  criar: { title: 'Criar QR Code', view: createView },
  historico: { title: 'Histórico', view: historyView, auth: true },
  configuracoes: { title: 'Configurações', view: settingsView, auth: true },
  entrar: { title: 'Entrar', view: (el) => authView(el, 'login'), guest: true },
  cadastro: { title: 'Criar conta', view: (el) => authView(el, 'register'), guest: true },
};

function renderNav(active) {
  const link = (route, label, i) => `<a href="#/${route}" class="${active === route ? 'active' : ''}"${active === route ? ' aria-current="page"' : ''}>${icon(i)} <span>${label}</span></a>`;
  $('#nav-links').innerHTML = [
    link('', 'Início', 'house'), link('criar', 'Criar', 'plus-square'),
    link('historico', 'Histórico', 'clock-history'), link('configuracoes', 'Configurações', 'gear'),
  ].join('');
  $('#nav-user').innerHTML = state.user
    ? `<span class="user-name">${icon('person-circle')} ${esc(state.user.name.split(' ')[0])}</span><button type="button" class="btn btn-sm btn-light" id="logout">Sair</button>`
    : '<a class="btn btn-sm btn-primary" href="#/entrar">Entrar</a>';
  const logout = $('#logout');
  if (logout) logout.onclick = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch (e) { return toast(e.message, 'error'); }
    state.user = null;
    clearDraft(); // não deixa dados para a próxima pessoa no mesmo navegador
    toast('Você saiu da conta.');
    if (location.hash === '#/') render(); else location.hash = '#/';
  };
  document.body.classList.toggle('no-motion', !prefs().animations);
}

let navigation = 0;
async function render() {
  const mine = ++navigation;
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  const name = Object.hasOwn(routes, path) ? path : '';
  const route = routes[name];
  if (route.auth && !state.user) { toast('Entre na sua conta para acessar essa área.', 'info'); location.hash = '#/entrar'; return; }
  if (route.guest && state.user) { location.hash = '#/criar'; return; }
  renderNav(name);
  document.title = `${route.title} · QR Code Generator`;
  const el = document.createElement('div');
  el.className = 'view';
  $$('dialog').forEach((d) => d.close());
  $('#app').replaceChildren(el);
  window.scrollTo(0, 0);
  try {
    await route.view(el, new URLSearchParams(query), () => mine === navigation);
  } catch (e) {
    console.error(e);
    if (mine === navigation) el.innerHTML = `<div class="container page"><div class="card-soft empty">${icon('exclamation-triangle')}<p>${esc(e.message)}</p><a class="btn btn-primary" href="#/">Voltar ao início</a></div></div>`;
  }
}

async function start() {
  try {
    state.user = (await api('/auth/me')).user;
  } catch (e) {
    toast(e.message, 'error'); // gerar QR Codes continua funcionando
  }
  window.addEventListener('hashchange', render);
  window.addEventListener('userchange', () => renderNav(location.hash.replace(/^#\/?/, '').split('?')[0]));
  render();
}
start();
