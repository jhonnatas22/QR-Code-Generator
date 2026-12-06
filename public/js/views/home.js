import { icon, esc, state } from '../ui.js';
import { renderSvg } from '../qr/renderer.js';
import { sanitizeDesign, TEMPLATES } from '../shared/design.js';
import { TYPES } from '../shared/content.js';
import { svgDataUrl } from '../qr/export.js';

const features = [
  ['lightning-charge', 'Geração instantânea', 'A prévia muda enquanto você digita, sem recarregar a página.'],
  ['palette', 'Personalização avançada', 'Cores, gradiente, estilos de pontos e cantos, logotipo e modelos prontos.'],
  ['patch-check', 'Leitura verificada', 'Cada código é testado por um leitor antes de você baixar.'],
  ['download', 'Vários formatos', 'PNG, SVG e PDF, além de copiar, compartilhar e imprimir.'],
  ['clock-history', 'Histórico organizado', 'Salve, pesquise, filtre, edite e baixe novamente quando quiser.'],
  ['shield-lock', 'Privacidade', 'O conteúdo salvo é cifrado, e sem conta nada sai do seu navegador.'],
];

export function homeView(el) {
  const demo = renderSvg(location.origin, sanitizeDesign(TEMPLATES.violet.design), 320).svg;
  el.innerHTML = `
  <section class="hero container">
    <div class="row align-items-center gy-5 gx-lg-5">
      <div class="col-lg-7">
        <span class="pill">${icon('stars')} Grátis e sem cadastro para gerar</span>
        <h1>Crie QR Codes <span class="gradient-text">com a sua identidade</span></h1>
        <p class="lead">Links, Wi-Fi, WhatsApp, contatos e muito mais. Personalize, baixe e organize tudo em um só lugar.</p>
        <div class="d-flex flex-wrap gap-3">
          <a class="btn btn-primary btn-lg" href="#/criar">${icon('qr-code')} Criar QR Code</a>
          ${state.user ? '<a class="btn btn-outline-primary btn-lg" href="#/historico">Ver meu histórico</a>' : '<a class="btn btn-outline-primary btn-lg" href="#/cadastro">Criar conta grátis</a>'}
        </div>
      </div>
      <div class="col-lg-5">
        <div class="demo-card">
          <img src="${svgDataUrl(demo)}" alt="QR Code de demonstração que abre este site" width="320" height="320">
          <p class="mb-0">${icon('phone')} Aponte a câmera: este código abre <strong>${esc(location.host)}</strong></p>
        </div>
      </div>
    </div>
  </section>
  <section class="container section">
    <h2>O que você pode criar</h2>
    <div class="type-chips">${Object.entries(TYPES).map(([k, t]) => `<a href="#/criar?tipo=${k}">${icon(t.icon)} ${t.label}</a>`).join('')}</div>
  </section>
  <section class="container section">
    <h2>Funcionalidades</h2>
    <div class="row g-4">${features.map(([i, t, d]) => `
      <div class="col-md-6 col-lg-4"><article class="card-soft feature h-100"><span class="feature-icon">${icon(i)}</span><h3>${t}</h3><p>${d}</p></article></div>`).join('')}
    </div>
  </section>`;
}
