// Constelación de emociones: cada tipo de carta es una constelación;
// cada carta, una estrella. Con los meses el cielo se va llenando.
import { icon } from '../lib/icons.js';
import { $, $$, esc, fmtDate, hash } from '../lib/dom.js';
import { categoryMeta } from '../shared/categories.js';
import { heartWalker, HEART_PATH } from '../lib/art.js';

const W = 400, H = 620;

export async function renderSky(app) {
  const stars = await app.be.constellation();
  const groups = {};
  stars.forEach((s) => { (groups[s.category] = groups[s.category] || []).push(s); });
  const keys = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length);

  // Posiciones fijas por categoría en una cuadrícula irregular (no cambian con el tiempo)
  const cols = 3;
  const anchors = {};
  keys.forEach((k, i) => {
    const h = hash(k);
    const col = i % cols, row = Math.floor(i / cols);
    anchors[k] = {
      x: 75 + col * 125 + ((h % 30) - 15),
      y: 70 + row * 130 + (((h >> 8) % 30) - 15) + (col === 1 ? 45 : 0),
    };
  });
  const height = Math.max(H, 120 + Math.ceil(keys.length / cols) * 130 + 60);

  const pos = (s, k, i) => {
    const h = hash(s.id);
    const ang = ((h % 360) / 180) * Math.PI;
    const rad = i === 0 ? 0 : 14 + (i % 5) * 5 + ((h >> 9) % 6);
    return { x: anchors[k].x + Math.cos(ang) * rad, y: anchors[k].y + Math.sin(ang) * rad * 0.8 };
  };

  const svg = keys.map((k) => {
    const meta = categoryMeta(k);
    const pts = groups[k].map((s, i) => ({ s, ...pos(s, k, i) }));
    const line = pts.length > 1 ? `<polyline class="cline" points="${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}"/>` : '';
    const dots = pts.map(({ s, x, y }) => {
      const size = s.favorite ? 22 : 15;
      const tx = (x - size / 2).toFixed(1), ty = (y - size / 2).toFixed(1);
      return `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${size * 0.9}" fill="${meta.color}" opacity=".16"/>
        <path class="cstar ${s.opened ? '' : 'unopened'}" d="${HEART_PATH}" transform="translate(${tx} ${ty}) scale(${size / 100})" fill="${meta.color}" stroke="#fff" stroke-width="${(1.6 * 100) / size}" data-id="${esc(s.id)}" tabindex="0" role="button" aria-label="${esc((s.title || 'Sobre sellado') + ', ' + fmtDate(s.date))}"/>
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="16" fill="transparent" data-id="${esc(s.id)}" aria-hidden="true"/></g>`;
    }).join('');
    const a = anchors[k];
    return `<g>${line}${dots}<text class="clabel" x="${a.x}" y="${a.y + 32}" text-anchor="middle">${esc(meta.label)} · ${groups[k].length}</text></g>`;
  }).join('');

  app.root.innerHTML = `<section class="view" aria-labelledby="sky-t">
    <h1 class="view-title" id="sky-t">Constelación</h1>
    <p class="view-lede">Cada carta es una estrella. Las del mismo tipo forman su propia constelación.</p>
    ${stars.length ? `<div class="sky-stats"><span><b>${stars.length}</b> estrellas</span><span><b>${keys.length}</b> constelaciones</span>${stars.some((s) => s.favorite) ? `<span>Las favoritas brillan más</span>` : ''}</div>
    <div class="sky-view"><svg class="sky-svg" viewBox="0 0 ${W} ${height}" role="group" aria-label="Constelaciones de cartas">${svg}</svg></div>`
    : `<div class="empty">${heartWalker()}<p>Se irá llenando con cada carta que abras.</p></div>`}
  </section>`;

  let tip = null;
  const showTip = (id) => {
    const s = stars.find((x) => x.id === id);
    if (!s) return;
    tip?.remove();
    tip = document.createElement('div');
    tip.className = 'sky-tip';
    tip.innerHTML = `<div><b>${esc(s.title || 'Sobre sellado')}</b><span>${fmtDate(s.date)} · ${esc(categoryMeta(s.category).label)}</span></div><a class="btn btn-gold" href="#/carta/${esc(s.id)}">Abrir</a>`;
    document.body.appendChild(tip);
    const off = () => { tip?.remove(); tip = null; removeEventListener('hashchange', off); };
    addEventListener('hashchange', off);
  };
  $$('[data-id]', app.root).forEach((c) => {
    c.addEventListener('click', () => showTip(c.dataset.id));
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); app.navigate(`#/carta/${c.dataset.id}`); } });
  });
  $('.sky-svg', app.root)?.addEventListener('click', (e) => { if (!e.target.dataset.id) { tip?.remove(); tip = null; } });
}
