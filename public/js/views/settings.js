import { api } from '../api.js';
import { state, $, esc, field, icon, busy, setErrors, toast, confirmDialog } from '../ui.js';
import { TEMPLATES } from '../shared/design.js';
import { clearDraft } from './create.js';

export function settingsView(el) {
  const u = state.user;
  const p = u.preferences;
  const button = (label, i = 'check2') => `<div class="col-12"><button class="btn btn-primary" type="submit">${icon(i)} ${label}</button></div>`;
  el.innerHTML = `
  <div class="container page settings">
    <header class="page-head"><h1>Configurações</h1></header>
    <div class="row g-4">
      <div class="col-lg-6">
        <section class="card-soft"><h2>${icon('person')} Perfil</h2>
          <p class="text-secondary">Conta criada em ${esc(new Date(u.createdAt).toLocaleDateString('pt-BR'))}.</p>
          <form id="profile" class="row g-3" novalidate>
            ${field({ name: 'name', label: 'Nome', value: u.name, max: 80 })}
            ${field({ name: 'email', label: 'E-mail', type: 'email', value: u.email, max: 190 })}
            ${field({ name: 'currentPassword', label: 'Senha atual (somente para trocar o e-mail)', type: 'password', autocomplete: 'current-password' })}
            ${button('Salvar perfil')}
          </form></section>
        <section class="card-soft"><h2>${icon('sliders')} Preferências</h2>
          <form id="preferences" class="row g-3">
            ${field({ name: 'downloadFormat', label: 'Formato de download preferido', type: 'select', value: p.downloadFormat, options: [['png', 'PNG'], ['svg', 'SVG'], ['pdf', 'PDF']] })}
            ${field({ name: 'pngSize', label: 'Resolução do PNG', type: 'select', value: p.pngSize, options: [[512, '512 × 512'], [1024, '1024 × 1024'], [2048, '2048 × 2048']] })}
            ${field({ name: 'defaultTemplate', label: 'Modelo inicial', type: 'select', value: p.defaultTemplate, options: Object.entries(TEMPLATES).map(([k, t]) => [k, t.label]) })}
            ${field({ name: 'autoSave', label: 'Salvar no histórico ao gerar', type: 'checkbox', value: p.autoSave })}
            ${field({ name: 'animations', label: 'Animações da interface', type: 'checkbox', value: p.animations })}
            ${button('Salvar preferências')}
          </form></section>
      </div>
      <div class="col-lg-6">
        <section class="card-soft"><h2>${icon('key')} Alterar senha</h2>
          <form id="password" class="row g-3" novalidate>
            ${field({ name: 'currentPassword', label: 'Senha atual', type: 'password', autocomplete: 'current-password' })}
            ${field({ name: 'newPassword', label: 'Nova senha', type: 'password', autocomplete: 'new-password', max: 72 })}
            ${button('Alterar senha')}
          </form></section>
        <section class="card-soft"><h2>${icon('shield-lock')} Conta</h2>
          <div class="d-flex flex-wrap gap-2">
            <a class="btn btn-light" href="/api/account/export" download>${icon('file-earmark-arrow-down')} Exportar meus dados</a>
            <button type="button" class="btn btn-light" id="logout-all">${icon('box-arrow-right')} Sair de todos os dispositivos</button>
          </div>
          <hr>
          <h3 class="h6 text-danger">Excluir conta</h3>
          <p class="text-secondary">Remove a conta e todos os QR Codes salvos. Não é possível desfazer.</p>
          <form id="delete" class="row g-3" novalidate>
            ${field({ name: 'password', label: 'Confirme sua senha', type: 'password', autocomplete: 'current-password' })}
            <div class="col-12"><button class="btn btn-outline-danger" type="submit">${icon('trash')} Excluir minha conta</button></div>
          </form></section>
      </div>
    </div>
  </div>`;
  // ids repetidos entre formulários: torna cada um único para os rótulos funcionarem
  el.querySelectorAll('form').forEach((form) => form.querySelectorAll('[id^="f-"]').forEach((input) => {
    const label = form.querySelector(`label[for="${input.id}"]`);
    input.id = `${form.id}-${input.name}`;
    if (label) label.htmlFor = input.id;
  }));

  const submit = (id, action) => {
    const form = $(`form#${id}`, el);
    form.onsubmit = (e) => {
      e.preventDefault();
      setErrors(form);
      busy(form.querySelector('button[type="submit"]'), () => action(Object.fromEntries(new FormData(form)), form), form);
    };
  };

  submit('profile', async (body) => {
    ({ user: state.user } = await api('/account/profile', { method: 'PUT', body }));
    toast('Perfil atualizado.');
    window.dispatchEvent(new Event('userchange'));
  });
  submit('preferences', async (body, form) => {
    const data = {
      downloadFormat: body.downloadFormat, pngSize: Number(body.pngSize), defaultTemplate: body.defaultTemplate,
      autoSave: form.elements.autoSave.checked, animations: form.elements.animations.checked,
    };
    ({ user: state.user } = await api('/account/preferences', { method: 'PUT', body: data }));
    clearDraft();
    window.dispatchEvent(new Event('userchange'));
    toast('Preferências salvas.');
  });
  submit('password', async (body, form) => {
    await api('/account/password', { method: 'PUT', body });
    form.reset();
    toast('Senha alterada. Outros dispositivos foram desconectados.');
  });
  const leave = (message) => {
    state.user = null;
    clearDraft();
    toast(message);
    location.hash = '#/';
  };
  submit('delete', async (body) => {
    if (!(await confirmDialog('Excluir conta?', 'Todos os seus dados serão apagados.', 'Excluir conta'))) return;
    await api('/account', { method: 'DELETE', body });
    leave('Conta excluída.');
  });
  $('#logout-all', el).onclick = (e) => busy(e.currentTarget, async () => {
    await api('/account/logout-all', { method: 'POST' });
    leave('Sessões encerradas.');
  });
}
