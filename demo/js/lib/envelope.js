// El sobre: marcado, apertura animada y pulsación larga.
import { prefersReducedMotion, wait } from './dom.js';

import { HEART_PATH } from './art.js';

// Lacre en forma de corazón, con brillo
const SEAL = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${HEART_PATH}" fill="var(--seal)" stroke="#1d0b11" stroke-width="6" stroke-linejoin="round"/><path d="M26 32q4-10 14-10" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="6" stroke-linecap="round"/></svg>`;
const FLAP = (fill, cls = '') => `<svg class="${cls}" viewBox="0 0 100 58" preserveAspectRatio="none" aria-hidden="true"><path d="M1.5 1.5H98.5L50 56Z" fill="${fill}"/></svg>`;

export function envelopeHtml({ mystery = false, opened = false, waiting = false, label = 'Abrir la carta de hoy', sealColor = null } = {}) {
  const cls = ['envelope', mystery && 'is-mystery', opened && 'is-opened', waiting && 'is-waiting'].filter(Boolean).join(' ');
  const style = sealColor ? ` style="--seal:${sealColor}"` : '';
  return `<button class="${cls}" type="button" aria-label="${label}"${style} ${waiting ? 'disabled' : ''}>
    <span class="env-back"></span>
    <span class="env-letter"></span>
    <span class="env-front"></span>
    <svg class="env-edges" viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden="true"><path d="M1 63L50 29.5 99 63"/><path d="M3 1H97Q99 1 99 3V61Q99 63 97 63H3Q1 63 1 61V3Q1 1 3 1Z"/></svg>
    <span class="env-flap">${FLAP('var(--env)')}${FLAP('var(--env-deep)', 'back')}</span>
    <span class="seal">${SEAL}</span>
  </button>`;
}

// Secuencia: el fondo cambia → el sobre se acerca → se abre → sale la hoja.
// Devuelve una promesa que se resuelve cuando hay que mostrar la carta.
export async function playOpening(envelope, { onWarm } = {}) {
  if (!envelope || prefersReducedMotion()) { onWarm?.(true); return; }
  const rect = envelope.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'opening';
  const clone = envelope.cloneNode(true);
  clone.removeAttribute('disabled');
  clone.tabIndex = -1;
  clone.style.position = 'fixed';
  clone.style.left = rect.left + 'px';
  clone.style.top = rect.top + 'px';
  clone.style.margin = '0';
  layer.appendChild(clone);
  const skip = document.createElement('button');
  skip.className = 'btn btn-quiet skip-btn';
  skip.type = 'button';
  skip.textContent = 'Saltar';
  document.body.append(layer, skip);
  envelope.style.visibility = 'hidden';

  let skipped = false;
  const done = new Promise((resolve) => {
    const finish = () => { skipped = true; resolve(); };
    skip.addEventListener('click', finish, { once: true });
    layer.addEventListener('click', finish, { once: true });
  });

  const steps = (async () => {
    onWarm?.(true);
    // centra el sobre en la pantalla
    const cx = innerWidth / 2 - rect.width / 2 - rect.left;
    const cy = innerHeight / 2 - rect.height / 2 - rect.top;
    clone.style.transition = 'transform 0.85s cubic-bezier(0.16, 1, 0.3, 1)';
    await wait(30);
    clone.style.transform = `translate(${cx}px, ${cy}px) scale(1.12)`;
    await wait(620); if (skipped) return;
    clone.classList.add('is-opened');
    await wait(700); if (skipped) return;
    clone.querySelector('.env-letter').style.transform = 'translateY(-62%)';
    await wait(520); if (skipped) return;
    clone.style.transition = 'transform 0.6s cubic-bezier(0.65,0,0.35,1), opacity 0.45s';
    clone.style.transform = `translate(${cx}px, ${cy + 120}px) scale(1.05)`;
    clone.style.opacity = '0';
    await wait(320);
  })();

  await Promise.race([steps, done]);
  layer.remove(); skip.remove();
  envelope.style.visibility = '';
}

// Pulsación larga (para secretos o desbloqueos). Devuelve una función para quitarla.
export function onLongPress(el, ms, { onStart, onProgress, onCancel, onDone }) {
  let timer = 0, start = 0, raf = 0, fired = false;
  const tick = () => {
    const p = Math.min(1, (performance.now() - start) / ms);
    onProgress?.(p);
    if (p < 1) raf = requestAnimationFrame(tick);
  };
  const down = (e) => {
    if (e.button > 0) return;
    fired = false; start = performance.now();
    onStart?.();
    raf = requestAnimationFrame(tick);
    timer = setTimeout(() => { fired = true; cancelAnimationFrame(raf); onDone?.(); }, ms);
  };
  const up = () => {
    clearTimeout(timer); cancelAnimationFrame(raf);
    if (!fired) onCancel?.();
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointerleave', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  // Evita que un click normal se dispare tras una pulsación larga completada
  el.addEventListener('click', (e) => { if (fired) { e.preventDefault(); e.stopImmediatePropagation(); fired = false; } }, true);
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); };
}
