import { api } from '../api.js';
import { state, $, $$, esc, icon, field, toast, busy, setErrors, prefs } from '../ui.js';
import { TYPES, validateContent, buildPayload } from '../shared/content.js';
import { DOT_STYLES, EYE_FRAMES, EYE_BALLS, EC_LEVELS, TEMPLATES, sanitizeDesign, readabilityProblem, MAX_LOGO_CHARS } from '../shared/design.js';
import { renderSvg } from '../qr/renderer.js';
import * as out from '../qr/export.js';

const DRAFT_KEY = 'qr-draft';

// Rascunho sobrevive à ida para o login. Senhas de Wi-Fi nunca são gravadas no navegador.
function saveDraft(m) {
  state.draft = m;
  const content = Object.fromEntries(Object.entries(m.content).map(([t, v]) => [t, { ...v, ...(t === 'wifi' ? { password: '' } : {}) }]));
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...m, content })); } catch { /* opcional */ }
}
function loadDraft() {
  if (state.draft) return state.draft;
  try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY)); } catch { return null; }
}
export function clearDraft() {
  state.draft = null;
  try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* opcional */ }
}

const newModel = () => ({ id: null, name: '', type: 'url', content: {}, design: sanitizeDesign(TEMPLATES[prefs().defaultTemplate].design) });

export async function createView(el, params, isCurrent) {
  let model;
  const editId = params.get('id');
  if (editId) {
    const { item } = await api(`/qrcodes/${encodeURIComponent(editId)}`);
    if (!isCurrent()) return;
    model = { id: item.id, name: item.name, type: item.type, content: { [item.type]: item.content }, design: item.design };
  } else {
    const draft = loadDraft();
    model = draft && !draft.id ? draft : newModel();
    if (Object.hasOwn(TYPES, params.get('tipo'))) model.type = params.get('tipo');
  }

  const choice = (key, map) => `<div class="col-12"><span class="form-label d-block">${{ dots: 'Estilo dos pontos', eyeFrame: 'Moldura dos cantos', eyeBall: 'Centro dos cantos' }[key]}</span>
    <div class="choices" data-key="${key}">${Object.entries(map).map(([v, l]) => `<button type="button" class="choice" data-value="${v}">${l}</button>`).join('')}</div></div>`;
  const color = (key, label) => `<div class="col-6 col-md-4"><label class="form-label" for="d-${key}">${label}</label><input type="color" class="form-control form-control-color w-100" id="d-${key}" data-design="${key}"></div>`;
  const check = (key, label) => `<div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="d-${key}" data-design="${key}"><label class="form-check-label" for="d-${key}">${label}</label></div>`;

  el.innerHTML = `
  <div class="container page">
    <header class="page-head">
      <h1>${model.id ? 'Editar QR Code' : 'Criar QR Code'}</h1>
      <button type="button" class="btn btn-light" id="new">${icon('plus-lg')} Novo</button>
    </header>
    <div class="row g-4">
      <div class="col-lg-7">
        <section class="card-soft">
          <h2><span class="step">1</span> Tipo de conteúdo</h2>
          <div class="type-grid">${Object.entries(TYPES).map(([k, t]) => `<button type="button" class="type-btn" data-type="${k}">${icon(t.icon)}<span>${t.label}</span></button>`).join('')}</div>
        </section>
        <section class="card-soft">
          <h2><span class="step">2</span> Informações</h2>
          <form id="content-form" class="row g-3" novalidate></form>
        </section>
        <section class="card-soft">
          <h2><span class="step">3</span> Personalização</h2>
          <span class="form-label d-block">Modelos prontos</span>
          <div class="templates">${Object.entries(TEMPLATES).map(([k, t]) => {
            const svg = renderSvg('QR', sanitizeDesign(t.design), 80).svg;
            return `<button type="button" class="template" data-template="${k}"><img src="${out.svgDataUrl(svg)}" alt=""><span>${t.label}</span></button>`;
          }).join('')}</div>
          <div class="row g-3 mt-1">
            ${color('fg', 'Cor do QR Code')}${color('bg', 'Cor de fundo')}${color('fg2', 'Segunda cor')}
            <div class="col-12 d-flex flex-wrap gap-4">${check('gradient', 'Usar gradiente')}
              <div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="custom-eye"><label class="form-check-label" for="custom-eye">Cor própria para os cantos</label></div>
              <input type="color" class="form-control form-control-color" id="d-eyeColor" aria-label="Cor dos cantos"></div>
            ${choice('dots', DOT_STYLES)}${choice('eyeFrame', EYE_FRAMES)}${choice('eyeBall', EYE_BALLS)}
            <div class="col-md-6"><label class="form-label" for="logo">Logotipo no centro</label>
              <input class="form-control" type="file" id="logo" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml">
              <button type="button" class="btn btn-sm btn-link text-danger px-0" id="remove-logo">${icon('x-circle')} Remover logotipo</button></div>
            <div class="col-md-6"><label class="form-label" for="d-logoSize">Tamanho do logotipo</label>
              <input type="range" class="form-range" id="d-logoSize" min="0.1" max="0.26" step="0.01" data-design="logoSize">
              <label class="form-label mt-2" for="d-ec">Correção de erros</label>
              <select class="form-select" id="d-ec" data-design="ec">${Object.entries(EC_LEVELS).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
          </div>
        </section>
      </div>
      <div class="col-lg-5">
        <aside class="card-soft preview-card">
          <div class="preview" id="preview" aria-live="polite"></div>
          <div class="status" id="status" aria-live="polite"></div>
          <div class="field mb-3"><label class="form-label" for="qr-name">Nome do QR Code</label>
            <input class="form-control" id="qr-name" maxlength="120" placeholder="Ex.: Cardápio da loja" value="${esc(model.name)}"></div>
          <button type="button" class="btn btn-primary btn-lg w-100" id="generate">${icon('qr-code')} ${model.id ? 'Salvar alterações' : 'Gerar QR Code'}</button>
          <p class="hint" id="save-hint"></p>
          <div class="download-grid">
            ${['png', 'svg', 'pdf'].map((f) => `<button type="button" class="btn ${prefs().downloadFormat === f ? 'btn-primary' : 'btn-outline-primary'}" data-download="${f}">${icon('download')} ${f.toUpperCase()}</button>`).join('')}
            <button type="button" class="btn btn-light" data-action="copy">${icon('clipboard')} Copiar</button>
            <button type="button" class="btn btn-light" data-action="share">${icon('share')} Compartilhar</button>
            <button type="button" class="btn btn-light" data-action="print">${icon('printer')} Imprimir</button>
          </div>
        </aside>
      </div>
    </div>
  </div>`;

  const form = $('#content-form', el);
  let current = null; // { text, design } da prévia válida
  let readable = false;
  let version = 0;
  let timer;

  const readForm = () => Object.fromEntries(TYPES[model.type].fields.map((f) => {
    const input = form.elements[f.name];
    return [f.name, f.type === 'checkbox' ? input.checked : input.value];
  }));

  function buildForm() {
    const values = model.content[model.type] || {};
    form.innerHTML = TYPES[model.type].fields.map((f) => field({
      ...f, type: f.name === 'password' ? 'password' : f.type, value: values[f.name] ?? '', autocomplete: 'off',
    })).join('');
    if (model.type === 'wifi') {
      form.insertAdjacentHTML('beforeend', '<div class="col-12"><div class="form-check"><input class="form-check-input" type="checkbox" id="show-pass"><label class="form-check-label" for="show-pass">Mostrar senha</label></div></div>');
      $('#show-pass', form).onchange = (e) => { form.elements.password.type = e.target.checked ? 'text' : 'password'; };
    }
    if (model.type === 'geo') {
      form.insertAdjacentHTML('beforeend', `<div class="col-12"><button type="button" class="btn btn-light" id="locate">${icon('crosshair')} Usar minha localização</button></div>`);
      $('#locate', form).onclick = () => {
        if (!navigator.geolocation) return toast('Geolocalização não disponível.', 'error');
        navigator.geolocation.getCurrentPosition(({ coords }) => {
          form.elements.lat.value = coords.latitude.toFixed(6);
          form.elements.lng.value = coords.longitude.toFixed(6);
          onContent();
        }, () => toast('Não foi possível obter a localização.', 'error'));
      };
    }
    $$('.type-btn', el).forEach((b) => b.classList.toggle('active', b.dataset.type === model.type));
  }

  function syncControls() {
    const d = model.design;
    $$('[data-design]', el).forEach((i) => { if (i.type === 'checkbox') i.checked = d[i.dataset.design]; else i.value = d[i.dataset.design]; });
    $('#d-fg2', el).disabled = !d.gradient;
    $('#custom-eye', el).checked = Boolean(d.eyeColor);
    $('#d-eyeColor', el).value = d.eyeColor || d.fg;
    $('#d-eyeColor', el).disabled = !d.eyeColor;
    $('#d-ec', el).disabled = Boolean(d.logo);
    if (d.logo) $('#d-ec', el).value = 'H';
    $('#d-logoSize', el).disabled = !d.logo;
    $('#remove-logo', el).classList.toggle('d-none', !d.logo);
    $$('.choices', el).forEach((g) => $$('.choice', g).forEach((b) => b.classList.toggle('active', b.dataset.value === d[g.dataset.key])));
  }

  const setStatus = (kind, text) => {
    const icons = { ok: 'patch-check-fill', warn: 'exclamation-triangle-fill', wait: 'hourglass-split', info: 'info-circle' };
    $('#status', el).className = `status ${kind}`;
    $('#status', el).innerHTML = `${icon(icons[kind])} <span>${esc(text)}</span>`;
  };
  const setEnabled = (on) => $$('[data-download], [data-action]', el).forEach((b) => { b.disabled = !on; });

  // Prévia em tempo real; o teste de leitura roda logo depois.
  function preview() {
    const mine = ++version;
    clearTimeout(timer);
    current = null;
    readable = false;
    setEnabled(false);
    const box = $('#preview', el);
    const { data, errors } = validateContent(model.type, readForm());
    const design = sanitizeDesign(model.design);
    let text = null;
    let problem = null;
    if (!Object.keys(errors).length) text = buildPayload(model.type, data);
    try {
      box.innerHTML = renderSvg(text ?? 'https://exemplo.com', design, 360).svg;
    } catch (e) {
      problem = e.message;
    }
    box.classList.toggle('placeholder-qr', !text || Boolean(problem));
    if (!text) return setStatus('info', 'Preencha os campos para gerar o seu QR Code.');
    problem ||= readabilityProblem(design);
    if (problem) return setStatus('warn', problem);
    setStatus('wait', 'Testando a leitura…');
    timer = setTimeout(async () => {
      const ok = await out.verifyReadable(text, design).catch(() => false);
      if (mine !== version || !isCurrent()) return;
      if (!ok) return setStatus('warn', 'O leitor de teste não conseguiu ler este visual. Reduza o logotipo ou escolha outro estilo.');
      current = { text, design };
      readable = true;
      setEnabled(true);
      setStatus('ok', 'Leitura verificada: pronto para usar.');
    }, 250);
  }

  function onContent() {
    model.content[model.type] = readForm();
    saveDraft(model);
    preview();
  }
  function onDesign() {
    saveDraft(model);
    syncControls();
    preview();
  }

  /** Valida o formulário e mostra os erros nos campos. */
  function validateAll() {
    const { data, errors } = validateContent(model.type, readForm());
    setErrors(form, errors);
    if (Object.keys(errors).length) { toast('Verifique os campos destacados.', 'error'); return null; }
    if (!readable) { toast($('#status span', el)?.textContent || 'Aguarde o teste de leitura.', 'error'); return null; }
    return data;
  }

  const qrName = () => $('#qr-name', el).value.trim() || `${TYPES[model.type].label} ${new Date().toLocaleDateString('pt-BR')}`;

  async function persist() {
    const data = validateAll();
    if (!data) return false;
    const body = { name: qrName(), type: model.type, content: data, design: model.design };
    const { item } = await api(model.id ? `/qrcodes/${model.id}` : '/qrcodes', { method: model.id ? 'PUT' : 'POST', body });
    model.id = item.id;
    model.name = item.name;
    if (!isCurrent()) return true;
    $('#qr-name', el).value = item.name;
    $('#generate', el).innerHTML = `${icon('check2')} Salvar alterações`;
    saveDraft(model);
    toast('Salvo no histórico.');
    return true;
  }

  $('#save-hint', el).innerHTML = state.user
    ? (prefs().autoSave ? 'Ao gerar, o código é salvo no seu histórico.' : `Salvamento automático desligado. <button type="button" class="btn btn-link btn-sm p-0 align-baseline" id="save">Salvar no histórico</button>`)
    : 'Você está sem conta: pode gerar e baixar à vontade. <a href="#/entrar">Entre</a> para salvar no histórico.';

  $$('.type-btn', el).forEach((b) => { b.onclick = () => { model.type = b.dataset.type; buildForm(); saveDraft(model); preview(); }; });
  form.addEventListener('input', (e) => {
    if (e.target.id === 'show-pass') return;
    e.target.classList.remove('is-invalid');
    e.target.closest('.field')?.querySelector('.invalid-feedback')?.remove();
    onContent();
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); $('#generate', el).click(); });
  $('#qr-name', el).oninput = (e) => { model.name = e.target.value; saveDraft(model); };

  $$('[data-design]', el).forEach((input) => input.addEventListener('input', () => {
    const key = input.dataset.design;
    model.design[key] = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
    onDesign();
  }));
  $('#custom-eye', el).onchange = (e) => { model.design.eyeColor = e.target.checked ? model.design.fg : ''; onDesign(); };
  $('#d-eyeColor', el).oninput = (e) => { model.design.eyeColor = e.target.value; onDesign(); };
  $$('.choice', el).forEach((b) => { b.onclick = () => { model.design[b.parentElement.dataset.key] = b.dataset.value; onDesign(); }; });
  $$('.template', el).forEach((b) => { b.onclick = () => {
    const { logo, logoSize } = model.design;
    model.design = sanitizeDesign({ ...TEMPLATES[b.dataset.template].design, logo, logoSize });
    onDesign();
  }; });

  // O logotipo é redesenhado em um canvas: vira um PNG pequeno e sem scripts.
  $('#logo', el).onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) return toast('Use uma imagem de até 5 MB.', 'error');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      let png = '';
      for (const max of [400, 300, 200]) {
        const scale = Math.min(1, max / Math.max(img.width || max, img.height || max));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.width || max) * scale));
        canvas.height = Math.max(1, Math.round((img.height || max) * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        png = canvas.toDataURL('image/png');
        if (png.length <= MAX_LOGO_CHARS) break;
      }
      if (png.length > MAX_LOGO_CHARS) throw new Error('grande');
      model.design.logo = png;
      onDesign();
    } catch {
      toast('Não foi possível usar essa imagem.', 'error');
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  $('#remove-logo', el).onclick = () => { model.design.logo = ''; $('#logo', el).value = ''; onDesign(); };

  $('#generate', el).onclick = (e) => busy(e.currentTarget, async () => {
    if (state.user && (prefs().autoSave || model.id)) await persist();
    else if (validateAll()) toast('QR Code gerado! Escolha como baixar.');
    else return;
    $('.preview', el)?.classList.add('pop');
    setTimeout(() => $('.preview', el)?.classList.remove('pop'), 500);
    if (window.innerWidth < 992) $('#preview', el)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, form);
  const save = $('#save', el);
  if (save) save.onclick = () => busy(save, persist, form);

  const payload = () => ({ name: qrName(), ...current, pngSize: prefs().pngSize });
  $$('[data-download]', el).forEach((b) => { b.onclick = () => current && busy(b, async () => {
    await out.download(b.dataset.download, payload());
    toast(`Download em ${b.dataset.download.toUpperCase()} iniciado.`);
  }); });
  const actions = {
    copy: async () => { await out.copyImage(current.text, current.design); toast('Imagem copiada.'); },
    share: async () => {
      const result = await out.share(payload());
      if (result === 'copied') toast('Este navegador não compartilha arquivos: a imagem foi copiada, é só colar.', 'info');
      if (result === 'downloaded') toast('Este navegador não compartilha arquivos: baixamos o PNG para você enviar.', 'info');
    },
    print: async () => out.print(payload()),
  };
  $$('[data-action]', el).forEach((b) => { b.onclick = () => current && busy(b, actions[b.dataset.action]); });

  $('#new', el).onclick = () => {
    clearDraft();
    if (location.hash === '#/criar') window.dispatchEvent(new HashChangeEvent('hashchange'));
    else location.hash = '#/criar';
  };

  buildForm();
  syncControls();
  preview();
}
