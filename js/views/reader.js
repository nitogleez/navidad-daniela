// Lectura de una carta: papel que se despliega, texto que aparece poco a poco,
// y al final las opciones (guardar, volver a leer, compartir, escuchar, responder).
import { icon } from '../lib/icons.js';
import { $, esc, fmtDate, toast, prefersReducedMotion, paragraphsHtml } from '../lib/dom.js';
import { categoryMeta, KIND_LABEL } from '../shared/categories.js';
import { heartArrow, heartHug, sparkle, heartSolid } from '../lib/art.js';

let layer = null;
let revealTimers = [];

export function closeReader(app) {
  if (!layer) return;
  revealTimers.forEach(clearTimeout);
  layer.remove();
  layer = null;
  document.body.classList.remove('is-reading');
  app.sky.setWarm(false);
  document.body.style.overflow = '';
}

export async function openReader(app, id) {
  closeReader(app);
  document.body.classList.add('is-reading');
  app.sky.setWarm(true);
  document.body.style.overflow = 'hidden';

  layer = document.createElement('div');
  layer.className = 'reader';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.innerHTML = `<button class="reader-close" type="button" aria-label="Cerrar la carta">${icon('back')}</button><div class="paper" aria-busy="true" style="min-height:60vh;display:grid;place-items:center"><div class="spinner"></div></div>`;
  document.body.appendChild(layer);
  const back = () => (app.navCount > 1 ? history.back() : app.navigate('#/'));
  $('.reader-close', layer).addEventListener('click', back);
  layer.addEventListener('keydown', (e) => { if (e.key === 'Escape') back(); });

  let l;
  try { l = await app.be.getLetter(id); } catch (e) { l = undefined; }
  if (!layer) return;
  if (!l) {
    $('.paper', layer).outerHTML = `<div class="paper"><p style="font-family:var(--font-serif);font-size:1.2rem">Esta carta no está disponible (todavía).</p><button class="pbtn" type="button" data-home>${icon('home', 'icon-sm')} Volver al inicio</button></div>`;
    $('[data-home]', layer).addEventListener('click', () => app.navigate('#/'));
    return;
  }

  const animate = !prefersReducedMotion();
  const fromEnvelope = app.fromEnvelope; app.fromEnvelope = false;
  const cat = categoryMeta(l.category || l.kind);
  const kindLabel = l.future_from_label || (l.kind !== 'daily' ? KIND_LABEL[l.kind] : (l.is_mystery ? 'Sobre misterioso' : ''));
  const writer = app.ctx?.writer_name;

  const html = `<article class="paper ${animate ? 'is-unfolding' : ''}" aria-labelledby="letter-title">
    <span class="deco tl">${heartArrow()}</span><span class="deco tr">${sparkle({ color: '#ff5c8d' })}</span>
    <div class="paper-meta"><time datetime="${l.date}">${fmtDate(l.date)}</time>${kindLabel ? `<span class="paper-kind">${esc(kindLabel)}</span>` : ''}</div>
    <h1 id="letter-title">${esc(l.title || 'Para ti')}</h1>
    <div class="letter-body">${paragraphsHtml(l.body, animate ? 'is-line' : '')}</div>
    ${writer ? `<button class="signature" type="button" aria-label="Firma">${esc(writer)}</button>` : ''}
    ${(l.photos || []).length ? `<div class="photos">${l.photos.map((p, i) => `<figure style="--r:${i % 2 ? 1.4 : -1.2}deg"><img data-path="${esc(p.path)}" alt="${esc(p.caption || 'Foto de un recuerdo')}" loading="lazy">${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
    <div class="audio-slot"></div>
    ${l.question ? questionHtml(l) : ''}
    <div class="paper-actions" ${animate ? 'hidden' : ''}>
      <button class="pbtn" type="button" data-fav aria-pressed="${l.favorite}">${icon('bookmark', 'icon-sm')}<span>${l.favorite ? 'Guardada' : 'Guardar'}</span></button>
      <button class="pbtn" type="button" data-replay>${icon('replay', 'icon-sm')} Volver a leer</button>
      <button class="pbtn" type="button" data-share>${icon('share', 'icon-sm')} Compartir</button>
      ${l.has_audio ? `<button class="pbtn" type="button" data-audio>${icon('listen', 'icon-sm')} Escuchar</button>` : ''}
      ${l.question && !l.answer ? `<button class="pbtn" type="button" data-answer>${icon('pen', 'icon-sm')} Responder</button>` : ''}
      <button class="pbtn" type="button" data-home>${icon('home', 'icon-sm')} Inicio</button>
    </div>
    <span class="deco br">${heartHug()}</span>
  </article>`;
  $('.paper', layer).outerHTML = html;
  const paper = $('.paper', layer);
  layer.scrollTop = 0;
  $('.reader-close', layer).focus({ preventScroll: true });

  app.be.markOpened(l.id).catch(() => {});

  paper.querySelectorAll('img[data-path]').forEach(async (img) => { const u = await app.be.signedUrl(img.dataset.path); if (u) img.src = u; else img.closest('figure').remove(); });

  // Texto progresivo; tocar el papel lo muestra todo de golpe
  const lines = [...paper.querySelectorAll('.letter-body p.is-line')];
  const actions = $('.paper-actions', paper);
  const showAll = () => {
    revealTimers.forEach(clearTimeout); revealTimers = [];
    lines.forEach((p) => p.classList.add('is-in'));
    actions.hidden = false;
  };
  function play(startDelay) {
    revealTimers.forEach(clearTimeout); revealTimers = [];
    lines.forEach((p) => p.classList.remove('is-in'));
    const perLine = Math.max(220, Math.min(520, 2600 / Math.max(1, lines.length)));
    lines.forEach((p, i) => revealTimers.push(setTimeout(() => p.classList.add('is-in'), startDelay + i * perLine)));
    revealTimers.push(setTimeout(() => { actions.hidden = false; }, startDelay + lines.length * perLine + 300));
  }
  if (lines.length) {
    play(fromEnvelope ? 450 : 650);
    paper.addEventListener('click', (e) => { if (!e.target.closest('button, a, textarea, input, label, audio')) showAll(); });
  }

  // Favorita, con pequeño destello
  $('[data-fav]', paper).addEventListener('click', async (e) => {
    const b = e.currentTarget;
    const next = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', next); b.querySelector('span').textContent = next ? 'Guardada' : 'Guardar';
    if (next) { b.classList.remove('just-saved'); void b.offsetWidth; b.classList.add('just-saved'); burst(b); }
    try { await app.be.setFavorite(l.id, next); app.invalidate(); } catch {
      b.setAttribute('aria-pressed', !next); toast('No se ha podido guardar. Inténtalo otra vez.', { error: true });
    }
  });
  $('[data-replay]', paper).addEventListener('click', () => {
    layer.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    if (lines.length) { actions.hidden = true; play(500); }
  });
  $('[data-share]', paper).addEventListener('click', async () => {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: l.title || 'Una carta', text: 'Una carta de 365 días para ti', url });
      else { await navigator.clipboard.writeText(url); toast('Enlace copiado. Solo se abre con tu sesión iniciada.'); }
    } catch { /* compartir cancelado */ }
  });
  $('[data-home]', paper).addEventListener('click', () => app.navigate('#/'));
  $('[data-answer]', paper)?.addEventListener('click', () => { const t = $('.question textarea', paper); t?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => t?.focus(), 400); });
  $('[data-audio]', paper)?.addEventListener('click', async (e) => {
    const audioBtn = e.currentTarget;
    const slot = $('.audio-slot', paper);
    if (!slot.firstChild) {
      const url = await app.be.signedUrl(l.audio_path);
      if (!url) return toast('No se ha podido cargar el audio.', { error: true });
      slot.innerHTML = `<audio controls preload="none" src="${esc(url)}"></audio>`;
    }
    const a = slot.querySelector('audio'); a.play().catch(() => {});
    audioBtn.remove();
  });
  $('.signature', paper)?.addEventListener('click', () => app.trySecret('firma'));
  bindQuestion(app, l, paper);
}

function questionHtml(l) {
  if (l.answer) {
    return `<section class="question" aria-label="Tu respuesta"><h2>${esc(l.question)}</h2>
      <p class="answered">${esc(l.answer.text)}</p>
      <button class="linkish" type="button" data-edit-answer>Cambiar mi respuesta</button></section>`;
  }
  return `<section class="question" aria-label="Pregunta"><h2>${esc(l.question)}</h2>
    <form>
      <label class="visually-hidden" for="ans">Tu respuesta</label>
      <textarea id="ans" class="textarea" maxlength="4000" placeholder="Solo yo voy a leer lo que escribas aquí" required></textarea>
      <label class="check"><input type="checkbox" name="allow"> Puedo tenerla en cuenta para escribirte más adelante</label>
      <button class="btn-ink" type="submit">Enviar respuesta</button>
    </form></section>`;
}

function bindQuestion(app, l, paper) {
  const sec = $('.question', paper);
  if (!sec) return;
  $('[data-edit-answer]', sec)?.addEventListener('click', () => {
    const prev = l.answer;
    l.answer = null;
    sec.outerHTML = questionHtml(l);
    const t = $('.question textarea', paper);
    t.value = prev.text;
    $('.question input[name=allow]', paper).checked = prev.allow_use;
    bindQuestion(app, l, paper);
    t.focus();
  });
  $('form', sec)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const text = f.querySelector('textarea').value.trim();
    if (!text) return f.querySelector('textarea').focus();
    const btn = f.querySelector('button');
    btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Enviando…';
    try {
      l.answer = await app.be.saveAnswer(l.id, text, f.allow.checked);
      sec.outerHTML = questionHtml(l);
      bindQuestion(app, l, paper);
      $('[data-answer]', paper)?.remove();
      toast('Respuesta guardada. Gracias por contestar.');
    } catch (err) {
      btn.removeAttribute('aria-busy'); btn.textContent = 'Enviar respuesta';
      toast(err.message || 'No se ha podido guardar la respuesta.', { error: true });
    }
  });
}

function burst(btn) {
  if (prefersReducedMotion()) return;
  const r = btn.getBoundingClientRect(), pr = btn.offsetParent.getBoundingClientRect();
  for (let i = 0; i < 8; i++) {
    const s = document.createElement('span');
    s.className = 'save-burst';
    s.innerHTML = heartSolid({ color: i % 2 ? '#ff5c8d' : '#e3233b', outline: false });
    const a = (i / 8) * Math.PI * 2;
    s.style.left = (r.left - pr.left + 22) + 'px';
    s.style.top = (r.top - pr.top + r.height / 2) + 'px';
    s.style.setProperty('--x', Math.cos(a) * 26 + 'px');
    s.style.setProperty('--y', Math.sin(a) * 26 + 'px');
    btn.offsetParent.appendChild(s);
    setTimeout(() => s.remove(), 850);
  }
}
