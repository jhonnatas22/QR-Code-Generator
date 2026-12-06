import { api } from '../api.js';
import { state, $, field, icon, busy, setErrors, toast } from '../ui.js';

export function authView(el, mode) {
  const register = mode === 'register';
  el.innerHTML = `
  <div class="container page auth">
    <section class="card-soft">
      <h1>${register ? 'Criar conta' : 'Entrar'}</h1>
      <p class="text-secondary">${register ? 'Salve e organize os seus QR Codes.' : 'Acesse o seu histórico de QR Codes.'}</p>
      <form id="auth-form" class="row g-3" novalidate>
        ${register ? field({ name: 'name', label: 'Nome', autocomplete: 'name', max: 80 }) : ''}
        ${field({ name: 'email', label: 'E-mail', type: 'email', autocomplete: 'email', max: 190 })}
        ${field({ name: 'password', label: 'Senha', type: 'password', autocomplete: register ? 'new-password' : 'current-password', max: 72 })}
        ${register ? '<div class="col-12 form-text mt-1">Mínimo de 8 caracteres, com letras e números.</div>' : ''}
        <div class="col-12"><button class="btn btn-primary w-100" type="submit">${icon(register ? 'person-plus' : 'box-arrow-in-right')} ${register ? 'Criar conta' : 'Entrar'}</button></div>
      </form>
      <p class="text-center mt-3 mb-0">${register ? 'Já tem conta? <a href="#/entrar">Entrar</a>' : 'Novo por aqui? <a href="#/cadastro">Criar conta</a>'}</p>
    </section>
  </div>`;
  const form = $('#auth-form', el);
  form.onsubmit = (e) => {
    e.preventDefault();
    setErrors(form);
    busy(form.querySelector('button'), async () => {
      const body = Object.fromEntries(new FormData(form));
      const { user } = await api(`/auth/${register ? 'register' : 'login'}`, { method: 'POST', body });
      state.user = user;
      toast(`Olá, ${user.name.split(' ')[0]}!`);
      location.hash = '#/criar';
    }, form);
  };
}
