// Portada: bienvenida, sobre del día y lo último.
import { icon } from '../lib/icons.js';
import { $, $$, esc, hash, madridHour, fmtDate, addDays, toast } from '../lib/dom.js';
import { envelopeHtml, playOpening, onLongPress } from '../lib/envelope.js';
import { KIND_LABEL } from '../shared/categories.js';
import { heartWalker, heartHug, heartArrow, sparkle } from '../lib/art.js';

const GREETINGS = {
  late: ['¿Qué haces despierta, <em>{n}</em>?', 'Es tardísimo, <em>{n}</em>'],
  morning: ['Buenos días, <em>{n}</em>', 'Hola, <em>{n}</em>'],
  afternoon: ['Buenas tardes, <em>{n}</em>', 'Hola otra vez, <em>{n}</em>'],
  evening: ['Buenas noches, <em>{n}</em>', 'Hola, <em>{n}</em>'],
};

function greeting(name, day) {
  const h = madridHour();
  const slot = h < 6 ? 'late' : h < 13 ? 'morning' : h < 20 ? 'afternoon' : 'evening';
  const list = GREETINGS[slot];
  return list[hash(day + slot) % list.length].replace('{n}', esc(name));
}

export async function renderHome(app) {
  const ctx = await app.refreshContext();
  const l = ctx.letter;
  const state = ctx.calendar_state || 'running';
  const total = ctx.total_days;
  const special = ctx.special_date;
  app.sky.setMode(special?.animation || null);

  let teaser = '';
  if (l?.teaser && !l.opened) teaser = l.teaser;
  else if (l?.opened) teaser = 'La de hoy ya la has abierto. Puedes volver a ella cuando quieras.';
  else if (state === 'ended') teaser = 'El calendario se cerró el día de Reyes. Las cartas siguen guardadas para cuando quieras volver.';
  else if (state === 'before') teaser = `Falta poco. La primera ventana se abre el ${fmtDate(ctx.start_date, { day: 'numeric', month: 'long' })}.`;
  else if (ctx.letter_pending) teaser = 'La de hoy todavía no ha llegado. Vuelve un poco más tarde.';

  const recent = (ctx.recent || []).slice(0, 4);
  const greet = special?.greeting ? esc(special.greeting) : greeting(ctx.reader_name || 'Daniela', ctx.today);

  app.root.innerHTML = `<section class="view home" aria-labelledby="greet">
    <div class="topbar" style="width:100%">
      <span class="daycount reveal" style="--d:.05s">${state === 'ended' ? 'Calendario cerrado' : state === 'before' ? 'Muy pronto' : total ? `Día <b>${ctx.project_day}</b> de ${total}` : `Día <b>${ctx.project_day}</b>`}</span>
      <button class="moon-btn ${app.secretPlaces.includes('luna') ? 'has-secret' : ''}" type="button" aria-label="El corazoncito">${heartHug()}</button>
    </div>
    <h1 class="greet reveal" id="greet" style="--d:.15s">${greet}</h1>
    ${special && !special.greeting ? `<p class="special-note reveal" style="--d:.3s">${esc(special.title)}</p>` : ''}
    ${teaser ? `<p class="teaser reveal" style="--d:.4s">${esc(teaser)}</p>` : ''}
    <div class="stage reveal" style="--d:.65s">
      <span class="arrowheart">${heartArrow()}</span>
      <span class="sparkle" style="right:6%;top:-8px">${sparkle()}</span>
      <span class="sparkle" style="left:4%;bottom:8px;animation-delay:.8s">${sparkle()}</span>
      ${l ? `<span class="walker">${heartWalker()}</span>` : ''}
      ${envelopeHtml({ mystery: l?.is_mystery && !l.opened, opened: l?.opened, waiting: !l, label: l ? (l.is_mystery && !l.opened ? 'Abrir el sobre misterioso' : 'Abrir la carta de hoy') : 'La carta de hoy aún no ha llegado' })}
    </div>
    <div class="home-actions reveal" style="--d:.95s">
      ${l ? `<button class="btn btn-gold" type="button" data-open>${l.opened ? icon('replay', 'icon-sm') + ' Volver a leerla' : 'Abrir la carta'}</button>` : ''}
      <a class="btn" href="#/archivo">${icon('book', 'icon-sm')} Cartas anteriores</a>
    </div>
    ${l?.is_mystery && !l.opened ? '<p class="home-hint reveal" style="--d:1.1s">Hoy el sobre viene sellado. No sabrás qué es hasta abrirlo.</p>' : ''}
    ${total && total <= 60 ? `<section class="advent reveal" style="--d:1.1s" aria-labelledby="adv-t"><h2 id="adv-t">Tu calendario</h2><div class="advent-grid" id="advent"></div></section>` : ''}
    ${recent.length ? `<section class="recent reveal" style="--d:1.25s" aria-labelledby="recent-t"><span class="deco">${sparkle({ color: '#ff5c8d' })}</span>
      <h2 id="recent-t">Lo último</h2>
      <ul class="recent-list">${recent.map(recentItem).join('')}</ul>
    </section>` : ''}
  </section>`;

  // Fotos firmadas de los recuerdos recientes
  app.root.querySelectorAll('img[data-path]').forEach(async (img) => {
    const url = await app.be.signedUrl(img.dataset.path);
    if (url) img.src = url; else img.replaceWith(Object.assign(document.createElement('span'), { className: 'thumb', innerHTML: icon('frame', 'icon-sm') }));
  });

  renderAdvent(app, ctx);

  const env = $('.envelope', app.root);
  const open = async () => {
    if (!l) return;
    await playOpening(env, { onWarm: (on) => { document.body.classList.toggle('is-reading', on); app.sky.setWarm(on); } });
    app.fromEnvelope = true;
    app.navigate(`#/carta/${l.id}`);
  };
  env.addEventListener('click', open);
  $('[data-open]', app.root)?.addEventListener('click', open);

  // Escondites: la luna y mantener pulsado el sobre
  const moon = $('.moon-btn', app.root);
  moon.addEventListener('click', async () => {
    const found = await app.trySecret('luna');
    if (found) moon.classList.remove('has-secret');
    else moon.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(-14deg) scale(1.12)' }, { transform: 'rotate(0) scale(1)' }], { duration: 600, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  });
  if (app.secretPlaces.includes('sobre_largo')) {
    onLongPress(env, 1100, {
      onStart: () => env.classList.add('is-holding'),
      onCancel: () => env.classList.remove('is-holding'),
      onDone: async () => { env.classList.remove('is-holding'); navigator.vibrate?.(15); await app.trySecret('sobre_largo'); },
    });
  }
}

function recentItem(r) {
  if (r.type === 'memory') {
    return `<li><a href="#/recuerdos">${r.photo ? `<img class="thumb" data-path="${esc(r.photo)}" alt="" width="46" height="46">` : `<span class="thumb">${icon('frame', 'icon-sm')}</span>`}
      <span><span class="t">${esc(r.title)}</span><span class="s">Recuerdo${r.date ? ' · ' + fmtDate(r.date) : ''}</span></span>${icon('next', 'icon-sm chev')}</a></li>`;
  }
  if (r.type === 'secret') {
    return `<li><a href="#/secretos"><span class="thumb">${icon('box', 'icon-sm')}</span>
      <span><span class="t">${esc(r.title || 'Un secreto encontrado')}</span><span class="s">En tu caja de secretos</span></span>${icon('next', 'icon-sm chev')}</a></li>`;
  }
  return `<li><a href="#/carta/${esc(r.id)}"><span class="thumb">${icon(r.kind === 'future' ? 'hourglass' : 'envelope', 'icon-sm')}</span>
    <span><span class="t">${esc(r.title || 'Una carta')}</span><span class="s">${esc(r.future_from_label || KIND_LABEL[r.kind] || 'Carta')}</span></span>${icon('next', 'icon-sm chev')}</a></li>`;
}

// Calendario de adviento: una ventanita por día entre la fecha de inicio y la de fin
async function renderAdvent(app, ctx) {
  const box = $('#advent', app.root);
  if (!box) return;
  const letters = await app.be.listLetters().catch(() => []);
  const byDate = {};
  for (const x of letters) if (x.kind === 'daily' && !byDate[x.date]) byDate[x.date] = x;
  const cells = [];
  for (let i = 0; i < ctx.total_days; i++) {
    const d = addDays(ctx.start_date, i);
    const x = byDate[d];
    const dd = new Date(d + 'T12:00:00Z');
    const label = dd.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
    const future = d > ctx.today && window.DEMO_ALL_OPEN !== true;
    const cls = ['win', future && 'locked', d === ctx.today && 'today', x && (x.opened ? 'opened' : 'new'), !future && !x && 'empty'].filter(Boolean).join(' ');
    const aria = future ? `Día ${i + 1}, ${label}: todavía cerrada` : x ? `Día ${i + 1}, ${label}: ${x.opened ? (x.title || 'carta') : 'sin abrir'}` : `Día ${i + 1}, ${label}`;
    const month = dd.toLocaleDateString('es-ES', { month: 'short', timeZone: 'UTC' }).replace('.', '');
    cells.push(`<button type="button" class="${cls}" data-id="${x && !future ? esc(x.id) : ''}" aria-label="${esc(aria)}" ${!future && !x ? 'disabled' : ''}><b>${dd.getUTCDate()}</b><small>${month}</small></button>`);
  }
  box.innerHTML = cells.join('');
  $$('.win', box).forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.id) return app.navigate(`#/carta/${b.dataset.id}`);
    if (b.classList.contains('locked')) {
      b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 280 });
      toast('Esa ventana todavía no se puede abrir. Paciencia.');
    }
  }));
}
