// «Más»: caja de secretos, respuestas, libro, notificaciones y ajustes.
import { icon } from '../lib/icons.js';
import { $, esc, fmtDate, toast, store } from '../lib/dom.js';
import { heartArrow, heartHug } from '../lib/art.js';
import { pushSupport, currentSubscription, enablePush, disablePush } from '../lib/push.js';

let deferredInstall = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

export async function renderMore(app) {
  const ctx = app.ctx || await app.refreshContext();
  const support = pushSupport();
  const sub = support.ok ? await currentSubscription().catch(() => null) : null;
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  app.root.innerHTML = `<section class="view" aria-labelledby="more-t">
    <h1 class="view-title" id="more-t">Más</h1>
    <p class="view-lede">Lo que se guarda, lo que se esconde y cómo quieres que te avise.</p>
    <ul class="menu">
      <li><a href="#/secretos">${icon('box')}<span>Caja de secretos<small>Notas escondidas por la web</small></span><span class="end">${ctx.secrets_found}</span></a></li>
      <li><a href="#/respuestas">${icon('pen')}<span>Mis respuestas<small>Lo que has contestado a las preguntas</small></span>${icon('next', 'icon-sm end')}</a></li>
      ${(ctx.book_years || []).map((y) => `<li><a href="#/libro/${y}">${icon('book')}<span>${ctx.book_season ? `El libro de la Navidad ${y}` : `El libro de ${y}`}<small>${ctx.book_season ? 'Todas las ventanas juntas, para guardarlo en PDF' : 'Todo el año en un sitio, para guardarlo en PDF'}</small></span>${icon('next', 'icon-sm end')}</a></li>`).join('')}
    </ul>
    <ul class="menu">
      <li><label class="row" for="push">${icon('bell')}<span>Avisarme cuando haya algo nuevo<small id="push-help">${support.ok ? (app.be.vapidPublicKey ? 'Un aviso discreto, sin contenido' : 'Todavía no está configurado') : esc(support.reason)}</small></span>
        <input class="switch" type="checkbox" id="push" ${sub ? 'checked' : ''} ${support.ok && app.be.vapidPublicKey ? '' : 'disabled'} aria-describedby="push-help"></label></li>
      <li><label class="row" for="calm">${icon('sparkle')}<span>Menos animaciones<small>Todo aparece sin movimiento</small></span>
        <input class="switch" type="checkbox" id="calm" ${document.documentElement.classList.contains('reduce-motion') ? 'checked' : ''}></label></li>
      ${!installed ? `<li><button type="button" id="install">${icon('download')}<span>Tenerla en la pantalla de inicio<small>${ios ? 'En Safari: Compartir → Añadir a pantalla de inicio' : 'Se abre como una app, sin barras del navegador'}</small></span></button></li>` : ''}
    </ul>
    <ul class="menu">
      ${ctx.is_admin ? `<li><a href="./admin.html">${icon('settings')}<span>Panel privado</span>${icon('next', 'icon-sm end')}</a></li>` : ''}
      <li><button type="button" id="logout">${icon('logout')}<span>Cerrar sesión</span></button></li>
    </ul>
  </section>`;

  $('#push', app.root)?.addEventListener('change', async (e) => {
    const on = e.target.checked;
    e.target.disabled = true;
    try {
      if (on) { await enablePush(app.be); toast('Listo. Te avisaré sin contar nada.'); }
      else { await disablePush(app.be); toast('Avisos desactivados.'); }
    } catch (err) { e.target.checked = !on; toast(err.message, { error: true }); }
    e.target.disabled = false;
  });
  $('#calm', app.root).addEventListener('change', (e) => {
    document.documentElement.classList.toggle('reduce-motion', e.target.checked);
    store('d365-reduce-motion', e.target.checked || null);
  });
  $('#install', app.root)?.addEventListener('click', async () => {
    if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; }
    else toast(ios ? 'Pulsa Compartir y luego «Añadir a pantalla de inicio».' : 'Abre el menú del navegador y elige «Instalar» o «Añadir a pantalla de inicio».', { ms: 5000 });
  });
  $('#logout', app.root).addEventListener('click', async () => { await app.be.signOut(); app.session = null; app.invalidate(); app.navigate('#/'); });
}

export async function renderSecrets(app) {
  const list = await app.be.foundSecrets();
  app.root.innerHTML = `<section class="view" aria-labelledby="sec-t">
    <a class="btn btn-quiet" href="#/mas" style="margin-left:-.9rem">${icon('back', 'icon-sm')} Más</a>
    <h1 class="view-title" id="sec-t" style="margin-top:1rem">Caja de secretos</h1>
    <p class="view-lede">Hay notas escondidas por la web. Algunas aparecen con el tiempo; otras hay que buscarlas.</p>
    ${list.length ? `<div class="slips">${list.map((s, i) => `<article class="slip paper" style="--r:${i % 2 ? 0.8 : -0.7}deg">${s.title ? `<h3>${esc(s.title)}</h3>` : ''}<p>${esc(s.body)}</p><time datetime="${esc(s.found_at)}">Encontrado el ${fmtDate(s.found_at.slice(0, 10))}</time></article>`).join('')}</div>`
    : `<div class="empty">${heartArrow()}<p>Todavía no has encontrado ninguno. Mira bien por la portada.</p></div>`}
  </section>`;
}

export async function renderAnswers(app) {
  const list = await app.be.myAnswers();
  app.root.innerHTML = `<section class="view" aria-labelledby="ans-t">
    <a class="btn btn-quiet" href="#/mas" style="margin-left:-.9rem">${icon('back', 'icon-sm')} Más</a>
    <h1 class="view-title" id="ans-t" style="margin-top:1rem">Mis respuestas</h1>
    <p class="view-lede">Solo las leo yo. Puedes borrar cualquiera cuando quieras.</p>
    ${list.length ? `<ul class="book-answers">${list.map((a) => `<li data-l="${esc(a.letter_id)}">
      <q>${esc(a.question)}</q><p>${esc(a.answer)}</p>
      <div style="display:flex;gap:.6rem;align-items:center;margin-top:.6rem;flex-wrap:wrap">
        <a class="btn btn-quiet" href="#/carta/${esc(a.letter_id)}" style="padding:0">Ver la carta</a>
        <span style="font-size:.8rem;color:var(--ink-400)">${a.allow_use ? 'Puedo tenerla en cuenta' : 'Solo para leerla'}</span>
        <button class="btn btn-quiet btn-danger" type="button" data-del="${esc(a.letter_id)}" style="margin-left:auto;border:0">${icon('trash', 'icon-sm')} Borrar</button>
      </div></li>`).join('')}</ul>`
    : `<div class="empty">${heartHug()}<p>Algunas cartas terminan con una pregunta. Lo que contestes aparecerá aquí.</p></div>`}
  </section>`;
  app.root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('¿Borrar esta respuesta? No se puede deshacer.')) return;
    await app.be.deleteAnswer(b.dataset.del);
    b.closest('li').remove();
    toast('Respuesta borrada.');
  }));
}
