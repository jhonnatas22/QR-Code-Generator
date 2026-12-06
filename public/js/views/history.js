import { api } from '../api.js';
import { $, $$, esc, icon, toast, busy, confirmDialog, prefs } from '../ui.js';
import { TYPES, buildPayload } from '../shared/content.js';
import { renderSvg } from '../qr/renderer.js';
import * as out from '../qr/export.js';

export async function historyView(el, params, isCurrent) {
  const filters = { search: '', type: '', sort: 'recent', page: 1 };
  el.innerHTML = `
  <div class="container page">
    <header class="page-head"><h1>Histórico</h1><a class="btn btn-primary" href="#/criar">${icon('plus-lg')} Novo QR Code</a></header>
    <div class="card-soft toolbar">
      <div class="search">${icon('search')}<input class="form-control" id="search" type="search" placeholder="Pesquisar por nome" aria-label="Pesquisar por nome"></div>
      <select class="form-select" id="type" aria-label="Filtrar por categoria"><option value="">Todas as categorias</option>${Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('')}</select>
      <select class="form-select" id="sort" aria-label="Ordenar"><option value="recent">Mais recentes</option><option value="oldest">Mais antigos</option><option value="name">Nome (A–Z)</option></select>
    </div>
    <p class="text-secondary" id="count" aria-live="polite"></p>
    <div class="row g-4" id="list"></div>
    <nav class="pager" id="pager"></nav>
  </div>`;

  let request = 0;
  async function load() {
    const mine = ++request;
    let data;
    try {
      data = await api(`/qrcodes?${new URLSearchParams(filters)}`);
    } catch (e) {
      return toast(e.message, 'error');
    }
    if (mine !== request || !isCurrent()) return;
    if (filters.page > data.pages) { filters.page = data.pages; return load(); }
    const list = $('#list', el);
    $('#count', el).textContent = `${data.total} ${data.total === 1 ? 'QR Code' : 'QR Codes'}`;
    if (!data.items.length) {
      const filtered = filters.search || filters.type;
      list.innerHTML = `<div class="col-12"><div class="card-soft empty">${icon(filtered ? 'search' : 'qr-code')}<p>${filtered ? 'Nenhum resultado para esses filtros.' : 'Você ainda não salvou nenhum QR Code.'}</p>${filtered ? '' : '<a class="btn btn-primary" href="#/criar">Criar o primeiro</a>'}</div></div>`;
    } else {
      list.innerHTML = data.items.map((q) => `
      <div class="col-sm-6 col-lg-4 col-xl-3"><article class="card-soft qr-card h-100" data-id="${q.id}">
        <div class="thumb"></div>
        <h2 title="${esc(q.name)}">${esc(q.name)}</h2>
        <div class="meta"><span class="badge-type">${icon(TYPES[q.type].icon)} ${TYPES[q.type].label}</span>
          <time datetime="${esc(q.createdAt)}">${new Date(q.createdAt).toLocaleDateString('pt-BR')}</time></div>
        <div class="card-actions">
          <a class="btn btn-sm btn-light" href="#/criar?id=${q.id}">${icon('pencil')} Editar</a>
          <div class="dropdown"><button class="btn btn-sm btn-outline-primary dropdown-toggle" data-bs-toggle="dropdown" type="button">${icon('download')} Baixar</button>
            <ul class="dropdown-menu">${['png', 'svg', 'pdf'].map((f) => `<li><button type="button" class="dropdown-item" data-download="${f}">${f.toUpperCase()}</button></li>`).join('')}</ul></div>
          <button type="button" class="btn btn-sm btn-outline-danger" data-delete aria-label="Excluir ${esc(q.name)}">${icon('trash')}</button>
        </div>
      </article></div>`).join('');

      for (const q of data.items) {
        const card = $(`[data-id="${q.id}"]`, list);
        const text = buildPayload(q.type, q.content);
        const img = new Image();
        img.alt = `Prévia de ${q.name}`;
        img.src = out.svgDataUrl(renderSvg(text, q.design, 200).svg);
        $('.thumb', card).append(img);
        $$('[data-download]', card).forEach((b) => { b.onclick = () => busy(b, async () => {
          await out.download(b.dataset.download, { name: q.name, text, design: q.design, pngSize: prefs().pngSize });
          toast('Download iniciado.');
        }); });
        $('[data-delete]', card).onclick = async (e) => {
          const button = e.currentTarget;
          if (!(await confirmDialog('Excluir QR Code?', `"${q.name}" será removido definitivamente.`))) return;
          await busy(button, async () => {
            await api(`/qrcodes/${q.id}`, { method: 'DELETE' });
            toast('QR Code excluído.');
            await load();
          });
        };
      }
    }
    $('#pager', el).innerHTML = data.pages > 1
      ? `<button type="button" class="btn btn-light" data-go="-1" ${data.page <= 1 ? 'disabled' : ''}>${icon('chevron-left')} Anterior</button><span>Página ${data.page} de ${data.pages}</span><button type="button" class="btn btn-light" data-go="1" ${data.page >= data.pages ? 'disabled' : ''}>Próxima ${icon('chevron-right')}</button>`
      : '';
    $$('[data-go]', el).forEach((b) => { b.onclick = () => { filters.page += Number(b.dataset.go); load(); }; });
  }

  let timer;
  $('#search', el).oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { filters.search = e.target.value; filters.page = 1; load(); }, 300); };
  for (const key of ['type', 'sort']) $(`#${key}`, el).onchange = (e) => { filters[key] = e.target.value; filters.page = 1; load(); };
  await load();
}
