// 365 días para ti — aplicación de Daniela
import { getBackend, IS_DEMO, offlineState } from './lib/backend.js';
import { startSky, shootingStar } from './lib/sky.js';
import { icon } from './lib/icons.js';
import { $, esc, toast, store } from './lib/dom.js';
import { heartHug } from './lib/art.js';
import { renderHome } from './views/home.js';
import { openReader, closeReader } from './views/reader.js';
import { renderArchive } from './views/archive.js';
import { renderSky } from './views/sky-view.js';
import { renderMemories } from './views/memories.js';
import { renderMore, renderSecrets, renderAnswers } from './views/more.js';
import { renderBook } from './views/book.js';
import { renderLogin } from './views/login.js';

if (store('d365-reduce-motion')) document.documentElement.classList.add('reduce-motion');

const app = {
  be: null,
  ctx: null,
  session: null,
  sky: startSky($('#sky')),
  root: $('#app'),
  secretPlaces: [],
  navigate(hash) { if (location.hash === hash) route(); else location.hash = hash; },
  async refreshContext() {
    app.ctx = await app.be.context();
    app.secretPlaces = await app.be.secretPlaces();
    return app.ctx;
  },
  async trySecret(place) {
    if (!app.secretPlaces.includes(place)) return false;
    const s = await app.be.findSecret(place).catch(() => null);
    if (!s) return false;
    app.secretPlaces = await app.be.secretPlaces();
    showSecret(s);
    return true;
  },
};
window.__app = app; // útil para depurar desde la consola

function showSecret(s) {
  const el = document.createElement('div');
  el.className = 'secret-sheet';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Has encontrado un secreto');
  el.innerHTML = `<div class="slip" style="--r:-1.2deg">${heartHug()}
      <span class="k">Has encontrado algo</span>
      ${s.title ? `<h3>${esc(s.title)}</h3>` : ''}
      <p>${esc(s.body)}</p>
      <button class="btn-ink" type="button">Guardarlo en la caja</button>
    </div>`;
  const close = () => { el.remove(); toast('Guardado en tu caja de secretos'); };
  el.querySelector('button').addEventListener('click', close);
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  document.body.appendChild(el);
  el.querySelector('button').focus();
}

const NAV = [
  ['#/', 'Hoy', 'envelope'],
  ['#/archivo', 'Archivo', 'book'],
  ['#/cielo', 'Estrellas', 'sky'],
  ['#/recuerdos', 'Recuerdos', 'frame'],
  ['#/mas', 'Más', 'more'],
];

function renderNav(active) {
  let nav = $('.bottom-nav');
  if (!nav) {
    nav = document.createElement('nav');
    nav.className = 'bottom-nav';
    nav.setAttribute('aria-label', 'Principal');
    document.body.appendChild(nav);
  }
  nav.hidden = false;
  nav.innerHTML = NAV.map(([href, label, ic]) => `<a href="${href}" ${active === href ? 'aria-current="page"' : ''}>${icon(ic)}<span>${label}</span>${href === '#/archivo' && app.ctx?.locked_specials ? '<i class="dot" aria-hidden="true"></i>' : ''}</a>`).join('');
}

function setOfflineBar(on) {
  let bar = $('.offline-bar');
  if (on && !bar) {
    bar = document.createElement('div');
    bar.className = 'offline-bar';
    bar.textContent = 'Sin conexión: estás viendo lo último que se guardó.';
    app.root.prepend(bar);
  } else if (!on && bar) bar.remove();
}
offlineState.listeners.add(setOfflineBar);

let currentView = null;
async function route() {
  app.navCount = (app.navCount || 0) + 1;
  const hash = location.hash || '#/';
  const [, section = '', param] = hash.match(/^#\/?([^/]*)\/?(.*)$/) || [];

  if (!app.session || !app.session.role) {
    $('.bottom-nav')?.setAttribute('hidden', '');
    return renderLogin(app, app.session);
  }

  // La carta se abre encima de la vista actual
  if (section === 'carta' && param) {
    if (!currentView) await show('#/', () => renderHome(app));
    return openReader(app, param);
  }
  closeReader(app);

  const routes = {
    '': ['#/', () => renderHome(app)],
    archivo: ['#/archivo', () => renderArchive(app)],
    cielo: ['#/cielo', () => renderSky(app)],
    recuerdos: ['#/recuerdos', () => renderMemories(app)],
    mas: ['#/mas', () => renderMore(app)],
    secretos: ['#/mas', () => renderSecrets(app)],
    respuestas: ['#/mas', () => renderAnswers(app)],
    libro: ['#/mas', () => renderBook(app, Number(param))],
  };
  const [nav, fn] = routes[section] || routes[''];
  await show(nav, fn, hash);
}

async function show(nav, fn, key = nav) {
  renderNav(nav);
  if (currentView === key) return;
  const old = app.root.querySelector('.view');
  if (old) { old.classList.add('is-leaving'); await new Promise((r) => setTimeout(r, 180)); }
  currentView = key;
  try {
    await fn();
  } catch (e) {
    console.warn(e);
    app.root.innerHTML = `<section class="view"><div class="empty">${icon('alert')}<p>No he podido cargar esto ahora mismo.</p><button class="btn" type="button" id="retry" style="margin-top:1.2rem">Volver a intentarlo</button></div></section>`;
    $('#retry').addEventListener('click', () => { currentView = null; route(); });
  }
  setOfflineBar(offlineState.offline);
  if (!location.hash.startsWith('#/carta')) window.scrollTo({ top: 0 });
}
app.invalidate = () => { currentView = null; };

// Estrellas fugaces de vez en cuando (alguna puede esconder un secreto)
function scheduleShootingStar() {
  setTimeout(() => {
    if (!document.hidden && (location.hash === '' || location.hash === '#/') && !document.body.classList.contains('is-reading')) {
      const catchable = app.secretPlaces.includes('estrella_fugaz');
      shootingStar({ catchable, onCatch: () => app.trySecret('estrella_fugaz') });
    }
    scheduleShootingStar();
  }, (app.secretPlaces.includes('estrella_fugaz') ? 14000 : 38000) + Math.random() * 16000);
}

async function boot() {
  if (IS_DEMO) {
    const r = document.createElement('div');
    r.className = 'demo-ribbon';
    r.textContent = 'Modo demostración';
    document.body.appendChild(r);
  }
  app.be = await getBackend();
  app.session = await app.be.session().catch(() => null);
  app.be.onAuth((event) => {
    if (event === 'SIGNED_OUT') { app.session = null; app.invalidate(); route(); }
    if (event === 'PASSWORD_RECOVERY') { app.recovering = true; app.invalidate(); renderLogin(app, app.session, { recovery: true }); }
  });
  if (app.session?.role) await app.refreshContext().catch(() => null);
  if (app.ctx?.is_admin) {
    const r = document.createElement('a');
    r.className = 'demo-ribbon';
    r.href = './admin.html';
    r.style.pointerEvents = 'auto';
    r.style.textDecoration = 'none';
    r.textContent = 'Estás viendo su web · ir a mi panel';
    document.body.appendChild(r);
  }
  addEventListener('hashchange', route);
  await route();
  scheduleShootingStar();
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* sin service worker: la web funciona igual */ });
}

boot().catch((e) => {
  console.error(e);
  app.root.innerHTML = '<section class="view"><div class="empty"><p>Algo no ha cargado bien. Prueba a recargar la página.</p></div></section>';
});

export { app, route };
