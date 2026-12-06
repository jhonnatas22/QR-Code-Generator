export const state = { user: null, draft: null };

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const icon = (name) => `<i class="bi bi-${name}" aria-hidden="true"></i>`;
export const prefs = () => state.user?.preferences ?? { downloadFormat: 'png', pngSize: 1024, defaultTemplate: 'classic', autoSave: true, animations: true };

export function toast(message, kind = 'success') {
  const el = document.createElement('div');
  el.className = `app-toast ${kind}`;
  el.setAttribute('role', 'status');
  const icons = { success: 'check-circle-fill', error: 'exclamation-octagon-fill', info: 'info-circle-fill' };
  el.innerHTML = `${icon(icons[kind])}<span>${esc(message)}</span>`;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), kind === 'error' ? 6000 : 3500);
}

export function setErrors(form, errors = {}) {
  $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
  $$('.invalid-feedback', form).forEach((el) => el.remove());
  for (const [name, message] of Object.entries(errors)) {
    const input = form.querySelector(`[name="${name}"]`);
    if (!input) continue;
    input.classList.add('is-invalid');
    const fb = document.createElement('div');
    fb.className = 'invalid-feedback d-block';
    fb.textContent = message;
    input.closest('.field')?.append(fb);
  }
  form.querySelector('.is-invalid')?.focus();
}

/** Executa uma ação com botão desabilitado e tratamento de erro padrão. */
export async function busy(button, action, form) {
  if (button) button.disabled = true;
  try {
    return await action();
  } catch (e) {
    if (form && e.fields) setErrors(form, e.fields);
    toast(e.fields?.design || e.message || 'Algo deu errado.', 'error');
    if (e.status === 401 && state.user) { state.user = null; location.hash = '#/entrar'; }
    return undefined;
  } finally {
    if (button) button.disabled = false;
  }
}

export function field({ name, label, type = 'text', value = '', col = 12, options, max, placeholder = '', required, autocomplete }) {
  const id = `f-${name}`;
  const attrs = `id="${id}" name="${name}"${max ? ` maxlength="${max}"` : ''} placeholder="${esc(placeholder)}"${autocomplete ? ` autocomplete="${autocomplete}"` : ''}`;
  if (type === 'checkbox') {
    return `<div class="col-12 field"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="${id}" name="${name}"${value ? ' checked' : ''}><label class="form-check-label" for="${id}">${esc(label)}</label></div></div>`;
  }
  let input;
  if (type === 'textarea') input = `<textarea class="form-control" rows="3" ${attrs}>${esc(value)}</textarea>`;
  else if (type === 'select') input = `<select class="form-select" id="${id}" name="${name}">${options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else input = `<input class="form-control" type="${type}" value="${esc(value)}" ${attrs}>`;
  return `<div class="col-${col === 6 ? '12 col-sm-6' : '12'} field"><label class="form-label" for="${id}">${esc(label)}${required ? ' <span class="text-danger">*</span>' : ''}</label>${input}</div>`;
}

export function confirmDialog(title, message, okLabel = 'Excluir') {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'app-dialog';
    d.innerHTML = `<h2 class="h5">${esc(title)}</h2><p class="text-secondary">${esc(message)}</p>
      <form method="dialog" class="d-flex gap-2 justify-content-end"><button class="btn btn-light" value="no">Cancelar</button><button class="btn btn-danger" value="yes">${esc(okLabel)}</button></form>`;
    document.body.append(d);
    d.addEventListener('close', () => { resolve(d.returnValue === 'yes'); d.remove(); });
    d.showModal();
  });
}
