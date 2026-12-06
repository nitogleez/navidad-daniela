// Panel privado — punto de entrada
import { getBackend, IS_DEMO } from '../lib/backend.js';
import { icon } from '../lib/icons.js';
import { $, $$, esc, toast } from '../lib/dom.js';
import { renderToday, renderLetters, renderEditor, renderWrite } from './letters.js';
import { renderMemories, renderStyle, renderAnswers, renderSurprises } from './content.js';
import { renderSettings, renderHistory, renderBackup } from './system.js';

const NAV = [
  ['hoy', 'Hoy', 'clock'],
  ['cartas', 'Cartas', 'envelope'],
  ['escribir', 'Escribir', 'pen'],
  ['recuerdos', 'Recuerdos', 'frame'],
  ['estilo', 'Mi forma de escribir', 'feather'],
  ['respuestas', 'Sus respuestas', 'quote'],
  ['sorpresas', 'Sorpresas', 'box'],
  ['historial', 'Historial', 'list'],
  ['ajustes', 'Ajustes', 'settings'],
  ['copia', 'Copia de seguridad', 'download'],
];

const adm = {
  be: null, settings: null, main: null,
  go(hash, force) { if (location.hash === hash && force) route(); else location.hash = hash; },
  refresh() { route(); },
};
window.__adm = adm;

function shell() {
  document.body.innerHTML = `<div class="adm">
    <header class="adm-top"><button class="btn" type="button" id="menu" aria-label="Abrir menú" aria-expanded="false">${icon('list', 'icon-sm')}</button><b>365 días para ti</b></header>
    <aside class="adm-side" aria-label="Secciones">
      <div class="adm-brand"><b>365 días para ti</b><span>Panel privado${IS_DEMO ? ' · demostración' : ''}</span></div>
      <nav class="adm-nav">${NAV.map(([id, label, ic]) => `<a href="#/${id}" data-nav="${id}">${icon(ic, 'icon-sm')}<span>${label}</span>${id === 'hoy' ? '<span class="badge" id="badge" hidden></span>' : ''}</a>`).join('')}</nav>
      <div class="foot adm-nav">
        <a href="./">${icon('eye', 'icon-sm')}<span>Ver su web</span></a>
        <a href="#/instalar" id="install-panel" hidden>${icon('download', 'icon-sm')}<span>Instalar mi panel</span></a>
        <a href="#/salir" id="logout">${icon('logout', 'icon-sm')}<span>Cerrar sesión</span></a>
      </div>
    </aside>
    <main class="adm-main" id="main" tabindex="-1"></main>
  </div>`;
  adm.main = $('#main');
  const root = $('.adm');
  $('#menu').addEventListener('click', (e) => { const open = root.classList.toggle('nav-open'); e.currentTarget.setAttribute('aria-expanded', open); });
  $('.adm-side').addEventListener('click', (e) => { if (e.target.closest('a')) root.classList.remove('nav-open'); });
  root.addEventListener('click', (e) => { if (e.target === root) { root.classList.remove('nav-open'); $('#menu').setAttribute('aria-expanded', 'false'); } });
  $('#logout').addEventListener('click', async (e) => { e.preventDefault(); await adm.be.signOut(); location.reload(); });
}

async function updateBadge() {
  try {
    const n = (await adm.be.list('letters', { select: 'id', eq: { status: 'pending_review' } })).length;
    const b = $('#badge');
    b.hidden = !n; b.textContent = n;
  } catch { /* sin conexión */ }
}

async function route() {
  const hash = location.hash.replace(/^#\/?/, '') || 'hoy';
  const [path, query = ''] = hash.split('?');
  const [section, id] = path.split('/');
  $$('[data-nav]').forEach((a) => a.toggleAttribute('aria-current', a.dataset.nav === (section === 'editor' ? 'cartas' : section)));
  $$('[data-nav][aria-current]').forEach((a) => a.setAttribute('aria-current', 'page'));
  adm.main.innerHTML = '<div class="spinner" style="margin:3rem auto"></div>';
  try {
    adm.settings = await adm.be.get('settings', 1);
    const params = new URLSearchParams(query);
    const views = {
      hoy: () => renderToday(adm), cartas: () => renderLetters(adm), editor: () => renderEditor(adm, id, params),
      escribir: () => renderWrite(adm), recuerdos: () => renderMemories(adm, id), estilo: () => renderStyle(adm),
      respuestas: () => renderAnswers(adm), sorpresas: () => renderSurprises(adm), historial: () => renderHistory(adm),
      ajustes: () => renderSettings(adm), copia: () => renderBackup(adm),
    };
    await Promise.race([(views[section] || views.hoy)(), new Promise((_, j) => setTimeout(() => j(new Error('ha tardado demasiado. Recarga la página.')), 12000))]);
    if (IS_DEMO && section !== 'editor') adm.main.insertAdjacentHTML('afterbegin', '<div class="notice">Modo demostración: lo que hagas aquí se guarda solo en este navegador. Sigue el README para conectarlo de verdad.</div>');
  } catch (e) {
    console.warn(e);
    adm.main.innerHTML = `<div class="notice is-error">No se ha podido cargar esta sección: ${esc(e.message)}</div>`;
  }
  updateBadge();
  window.scrollTo({ top: 0 });
}

function loginView(msg = '') {
  document.body.innerHTML = `<div class="adm-login"><form id="lf" novalidate>
    <h1 style="font-family:var(--font-serif);font-weight:400;font-size:2rem;margin:0">Panel privado</h1>
    <p class="muted" style="margin:0;color:var(--ink-400)">Solo para quien escribe las cartas.</p>
    <label class="field"><span>Correo</span><input class="input" name="email" type="email" autocomplete="username" required></label>
    <label class="field"><span>Contraseña</span><input class="input" name="password" type="password" autocomplete="current-password" required></label>
    <p class="form-error" role="alert">${esc(msg)}</p>
    <button class="btn btn-gold" type="submit">Entrar</button></form></div>`;
  $('#lf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    try { await adm.be.signIn(f.email.value.trim(), f.password.value); boot(); }
    catch (err) { $('.form-error').textContent = err.message; }
  });
}

async function boot() {
  adm.be = await getBackend();
  const session = await adm.be.session().catch(() => null);
  if (!session) return loginView();
  if (session.role !== 'admin') {
    document.body.innerHTML = '<div class="adm-login"><div style="display:grid;gap:1rem;max-width:340px;text-align:center"><p style="font-size:1.1rem;margin:0">Esto no es para ti.</p><a class="btn btn-gold" href="./">Volver a mis cartas</a></div></div>';
    return;
  }
  shell();
  window.onhashchange = route;
  await route();
}

let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; const b = $('#install-panel'); if (b) b.hidden = false; });
document.addEventListener('click', async (e) => {
  if (!e.target.closest('#install-panel')) return;
  e.preventDefault();
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#install-panel').hidden = true; }
});
if (!window.APP_PANEL && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});

boot().catch((e) => { console.error(e); toast('No se ha podido iniciar el panel.', { error: true }); });
