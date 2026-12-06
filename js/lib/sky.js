// Fondo vivo: corazoncitos y destellos que suben muy despacio.
// Un solo <canvas>, se pausa cuando la pestaña no está visible.
import { prefersReducedMotion } from './dom.js';
import { heartArrow } from './art.js';

const HEART = new Path2D('M50 88C20 68 6 50 10 32 14 14 36 10 50 28 64 10 86 14 90 32 94 50 80 68 50 88Z');
const COLORS = ['#ffffff', '#ff5c8d', '#e3233b', '#ffd1df'];

export function startSky(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  let w = 0, h = 0, dpr = 1, items = [], raf = 0, last = 0, mode = null, calm = false;

  function make(y) {
    const sparkle = Math.random() < 0.38;
    return {
      x: Math.random() * w, y: y ?? Math.random() * h,
      s: sparkle ? 5 + Math.random() * 6 : 5 + Math.random() * 9,
      vy: -(0.006 + Math.random() * 0.014), sway: Math.random() * Math.PI * 2,
      rot: (Math.random() - 0.5) * 0.6, a: 0.25 + Math.random() * 0.45,
      c: sparkle ? '#ffffff' : COLORS[1 + Math.floor(Math.random() * 3)], sparkle,
    };
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    items = Array.from({ length: Math.round(Math.min(34, (w * h) / 22000)) }, () => make());
  }
  function drawSparkle(p, t) {
    const k = 0.6 + 0.4 * Math.sin(t / 600 + p.sway);
    const r = p.s * k;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r); ctx.quadraticCurveTo(p.x, p.y, p.x + r, p.y);
    ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r); ctx.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
    ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
    ctx.strokeStyle = `rgba(255,255,255,${p.a + 0.3})`; ctx.lineWidth = 1.6; ctx.stroke();
  }
  function frame(t) {
    const dt = Math.min(64, t - (last || t)); last = t;
    const reduce = prefersReducedMotion();
    ctx.clearRect(0, 0, w, h);
    const speed = mode === 'polvo_dorado' ? 2.2 : 1;
    for (const p of items) {
      if (!reduce && !calm) {
        p.y += p.vy * dt * speed;
        p.x += Math.sin(t / 1800 + p.sway) * 0.08;
        if (p.y < -20) Object.assign(p, make(h + 20));
      }
      if (p.sparkle || mode === 'lluvia_estrellas') { drawSparkle(p, t); continue; }
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(p.s / 100, p.s / 100); ctx.translate(-50, -50);
      ctx.globalAlpha = p.a; ctx.fillStyle = p.c; ctx.fill(HEART);
      ctx.restore();
    }
    if (mode === 'aurora' && !reduce) {
      const g = ctx.createLinearGradient(0, 0, w, h * 0.4);
      const k = 0.5 + 0.5 * Math.sin(t / 3500);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.12 + 0.1 * k})`); g.addColorStop(1, 'rgba(255,92,141,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h * 0.45);
    }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  resize(); start();
  return {
    setMode(m) { mode = m; if (m === 'polvo_dorado' || m === 'lluvia_estrellas') items.push(...Array.from({ length: 18 }, () => make())); },
    setWarm(on) { calm = on; },   // mientras se lee, el fondo se queda quieto
  };
}

// Corazón con flecha que cruza la portada (escondite de secretos «estrella_fugaz»)
export function shootingStar({ onCatch, catchable }) {
  if (prefersReducedMotion()) return;
  const b = document.createElement('button');
  b.className = 'shooting-star';
  b.innerHTML = heartArrow();
  if (catchable) b.setAttribute('aria-label', 'Un corazón que pasa volando');
  else { b.tabIndex = -1; b.style.pointerEvents = 'none'; b.setAttribute('aria-hidden', 'true'); }
  b.style.left = (78 + Math.random() * 14) + 'vw';
  b.style.top = (8 + Math.random() * 18) + 'vh';
  b.addEventListener('click', () => { b.remove(); onCatch?.(); }, { once: true });
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 4300);
}
