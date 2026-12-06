// Archivo: «Volver a sentir», cartas selladas, calendario o lista, filtros y búsqueda.
import { icon } from '../lib/icons.js';
import { $, $$, esc, fmtDate, fmtMonth, todayMadrid, toast, store } from '../lib/dom.js';
import { categoryMeta } from '../shared/categories.js';
import { onLongPress } from '../lib/envelope.js';
import { heartWalker, heartSolid } from '../lib/art.js';

const state = { mode: store('d365-archive-mode') || 'calendar', filter: 'all', month: null, query: '' };

export async function renderArchive(app) {
  const [letters, locked] = await Promise.all([app.be.listLetters(), app.be.lockedSpecials().catch(() => [])]);
  state.month = state.month || todayMadrid().slice(0, 7);
  const cats = [...new Set(letters.map((l) => l.category || l.kind))].map(categoryMeta);

  app.root.innerHTML = `<section class="view" aria-labelledby="arch-t">
    <h1 class="view-title" id="arch-t">Archivo</h1>
    <p class="view-lede">${letters.length === 1 ? 'Una carta' : `${letters.length} cartas`} hasta hoy. Todas se quedan aquí.</p>
    ${letters.some((l) => l.opened) ? `<button class="feel-again" type="button" data-again>${icon('replay')}<span><b>Volver a sentir</b><span>Abre una carta antigua al azar</span></span>${heartWalker({ color: '#ff7aa2' })}</button>` : ''}
    <div class="sealed-list">${locked.map(sealedHtml).join('')}</div>
    <div class="archive-tools">
      <div class="search-row">
        <label class="visually-hidden" for="q">Buscar en las cartas</label>
        <input class="input" id="q" type="search" placeholder="Buscar una palabra…" value="${esc(state.query)}" autocomplete="off">
        <label class="date-jump" title="Ir a una fecha"><span class="visually-hidden">Ir a una fecha</span>
          <input class="input" type="date" id="jump" max="${todayMadrid()}">
          <span class="btn" aria-hidden="true">${icon('calendar', 'icon-sm')}</span></label>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:.6rem;flex-wrap:wrap">
        <div class="segmented" role="group" aria-label="Vista">
          <button type="button" data-mode="calendar" aria-pressed="${state.mode === 'calendar'}">Calendario</button>
          <button type="button" data-mode="list" aria-pressed="${state.mode === 'list'}">Lista</button>
        </div>
      </div>
      <div class="chips" role="group" aria-label="Filtrar">
        <button class="chip" type="button" data-f="all" aria-pressed="${state.filter === 'all'}">Todas</button>
        <button class="chip" type="button" data-f="unopened" aria-pressed="${state.filter === 'unopened'}">Sin abrir</button>
        <button class="chip" type="button" data-f="favorite" aria-pressed="${state.filter === 'favorite'}">${icon('bookmark', 'icon-sm')} Favoritas</button>
        ${cats.map((c) => `<button class="chip" type="button" data-f="cat:${c.id}" style="--c:${c.color}" aria-pressed="${state.filter === 'cat:' + c.id}"><i></i>${esc(c.label)}</button>`).join('')}
      </div>
    </div>
    <div id="arch-body"></div>
    <button class="archive-end" type="button" aria-label="Final del archivo">${heartSolid({ color: '#ff5c8d' })}fin del archivo, por ahora</button>
  </section>`;

  let current = letters;
  const body = $('#arch-body', app.root);
  const apply = () => {
    let rows = current;
    if (state.filter === 'unopened') rows = rows.filter((l) => !l.opened);
    else if (state.filter === 'favorite') rows = rows.filter((l) => l.favorite);
    else if (state.filter.startsWith('cat:')) rows = rows.filter((l) => (l.category || l.kind) === state.filter.slice(4));
    body.innerHTML = state.mode === 'calendar' && !state.query ? calendarHtml(rows, state.month) : listHtml(rows);
    $$('[data-month]', body).forEach((b) => b.addEventListener('click', () => { state.month = shiftMonth(state.month, +b.dataset.month); apply(); }));
    $$('[data-day]', body).forEach((b) => b.addEventListener('click', () => {
      const ids = b.dataset.day.split(',');
      if (ids.length === 1) app.navigate(`#/carta/${ids[0]}`);
      else { state.mode = 'list'; state.query = ''; current = letters.filter((l) => ids.includes(l.id)); apply(); }
    }));
  };
  apply();

  $$('[data-mode]', app.root).forEach((b) => b.addEventListener('click', () => {
    state.mode = b.dataset.mode; store('d365-archive-mode', state.mode);
    $$('[data-mode]', app.root).forEach((x) => x.setAttribute('aria-pressed', x === b));
    current = letters; apply();
  }));
  $$('[data-f]', app.root).forEach((b) => b.addEventListener('click', () => {
    state.filter = b.dataset.f;
    $$('[data-f]', app.root).forEach((x) => x.setAttribute('aria-pressed', x === b));
    apply();
  }));

  let t;
  $('#q', app.root).addEventListener('input', (e) => {
    clearTimeout(t);
    t = setTimeout(async () => {
      state.query = e.target.value.trim();
      current = state.query.length >= 2 ? await app.be.searchLetters(state.query).catch(() => []) : letters;
      apply();
      if (state.query.length >= 2 && !current.length) body.innerHTML = `<div class="empty">${icon('search')}<p>Ninguna carta dice «${esc(state.query)}». Todavía.</p></div>`;
    }, 260);
  });
  $('#jump', app.root).addEventListener('change', (e) => {
    const d = e.target.value;
    if (!d) return;
    const hit = letters.find((l) => l.date === d);
    if (hit) app.navigate(`#/carta/${hit.id}`);
    else { state.mode = 'calendar'; state.month = d.slice(0, 7); apply(); toast(`No hay carta el ${fmtDate(d)}.`); }
  });
  $('[data-again]', app.root)?.addEventListener('click', async () => {
    const id = await app.be.randomOld(null);
    if (id) app.navigate(`#/carta/${id}`);
  });
  $('.archive-end', app.root).addEventListener('click', () => app.trySecret('final_archivo'));
  bindSealed(app);
}

function sealedHtml(s) {
  const how = s.unlock_type === 'word'
    ? `<form data-word="${esc(s.id)}"><label class="visually-hidden" for="w-${esc(s.id)}">Palabra para abrirla</label><input class="input" id="w-${esc(s.id)}" autocomplete="off" placeholder="La palabra que la abre"><button class="btn btn-gold" type="submit">Abrir</button></form>`
    : '';
  return `<div class="sealed" data-sealed="${esc(s.id)}">
    <button class="mini-seal" type="button" data-hold="${s.unlock_type === 'tap' ? esc(s.id) : ''}" aria-label="${s.unlock_type === 'tap' ? 'Mantén pulsado el lacre para abrirla' : 'Carta sellada'}">
      ${heartSolid()}<svg class="ring" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="33"/></svg></button>
    <p><b>Una carta sellada</b>${esc(s.hint || (s.unlock_type === 'tap' ? 'Mantén pulsado el lacre para abrirla.' : 'Se abre con una palabra.'))}</p>
    ${how}
  </div>`;
}

function bindSealed(app) {
  $$('[data-word]', app.root).forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = f.querySelector('input').value;
    if (!val.trim()) return;
    const ok = await app.be.unlockSpecial(f.dataset.word, val).catch(() => false);
    if (ok) { app.invalidate(); app.navigate(`#/carta/${f.dataset.word}`); }
    else { f.querySelector('input').value = ''; f.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 320 }); toast('Esa no es. Piensa un poco más.'); }
  }));
  $$('[data-hold]', app.root).forEach((b) => {
    if (!b.dataset.hold) return;
    const ring = b.querySelector('.ring circle');
    onLongPress(b, 1600, {
      onProgress: (p) => { ring.style.strokeDashoffset = String(207 * (1 - p)); },
      onCancel: () => { ring.style.strokeDashoffset = '207'; },
      onDone: async () => {
        navigator.vibrate?.(20);
        if (await app.be.unlockSpecial(b.dataset.hold, null).catch(() => false)) { app.invalidate(); app.navigate(`#/carta/${b.dataset.hold}`); }
      },
    });
  });
}

function shiftMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

function calendarHtml(letters, ym) {
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // lunes primero
  const today = todayMadrid();
  const byDay = {};
  letters.forEach((l) => { (byDay[l.date] = byDay[l.date] || []).push(l); });
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('<span></span>');
  for (let d = 1; d <= days; d++) {
    const iso = `${ym}-${String(d).padStart(2, '0')}`;
    const ls = byDay[iso] || [];
    const main = ls[0];
    const c = main ? categoryMeta(main.category || main.kind).color : '';
    const cls = ['cal-day', ls.length && 'has', iso === today && 'today', ls.some((l) => !l.opened) && 'unopened', ls.some((l) => l.favorite) && 'fav'].filter(Boolean).join(' ');
    const label = ls.length ? `${fmtDate(iso)}: ${ls.map((l) => l.title || 'sobre sellado').join(', ')}${ls.some((l) => !l.opened) ? ' (sin abrir)' : ''}` : fmtDate(iso);
    cells.push(ls.length
      ? `<button type="button" class="${cls}" style="--c:${c}" data-day="${ls.map((l) => l.id).join(',')}" aria-label="${esc(label)}">${d}<i class="star"></i></button>`
      : `<span class="${cls}" aria-label="${esc(label)}">${d}</span>`);
  }
  const canNext = ym < today.slice(0, 7);
  return `<div class="cal">
    <div class="cal-head">
      <button class="btn" type="button" data-month="-1" aria-label="Mes anterior">${icon('back', 'icon-sm')}</button>
      <h3>${fmtMonth(ym + '-01')}</h3>
      <button class="btn" type="button" data-month="1" aria-label="Mes siguiente" ${canNext ? '' : 'disabled'}>${icon('next', 'icon-sm')}</button>
    </div>
    <div class="cal-grid">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<span class="cal-dow" aria-hidden="true">${d}</span>`).join('')}${cells.join('')}</div>
    <div class="cal-legend"><span><i style="background:var(--white)"></i> Carta</span><span><i style="background:var(--pink-500)"></i> Sin abrir</span><span>${'<span style="display:inline-block;width:16px">' + heartSolid({ outline: false }) + '</span>'} Favorita</span></div>
  </div>`;
}

function listHtml(letters) {
  if (!letters.length) return `<div class="empty">${icon('book')}<p>Aquí no hay cartas con ese filtro.</p></div>`;
  const groups = {};
  letters.forEach((l) => { (groups[l.date.slice(0, 7)] = groups[l.date.slice(0, 7)] || []).push(l); });
  return Object.entries(groups).map(([ym, ls]) => `<section class="month-group"><h3>${fmtMonth(ym + '-01')}</h3><ul class="entries">${ls.map((l) => {
    const c = categoryMeta(l.category || l.kind);
    const d = new Date(l.date + 'T12:00:00Z');
    return `<li class="entry ${l.opened ? '' : 'is-new'}"><a href="#/carta/${esc(l.id)}">
      <span class="d"><b>${d.getUTCDate()}</b><span>${d.toLocaleDateString('es-ES', { weekday: 'short', timeZone: 'UTC' })}</span></span>
      <span><span class="t">${l.favorite ? icon('bookmark', 'icon-sm') : ''}${esc(l.title || 'Sobre sellado')}</span>
      ${l.excerpt ? `<span class="x">${esc(l.excerpt)}</span>` : ''}
      <span class="c" style="--c:${c.color}"><i></i>${esc(l.future_from_label || c.label)}</span></span></a></li>`;
  }).join('')}</ul></section>`).join('');
}
