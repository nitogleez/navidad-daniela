// Ayudas pequeñas de interfaz: escapar texto, avisos, fechas.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function paragraphsHtml(text, cls = '') {
  return String(text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    .map((p) => `<p class="${cls}">${esc(p)}</p>`).join('');
}

let region;
export function toast(message, { error = false, ms = 3200 } = {}) {
  if (!region) {
    region = document.createElement('div');
    region.className = 'toast-region';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.appendChild(region);
  }
  const el = document.createElement('div');
  el.className = 'toast' + (error ? ' is-error' : '');
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 320); }, ms);
}

const TZ = 'Europe/Madrid';
export function todayMadrid() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
export function madridHour() {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
}
const d12 = (iso) => new Date(iso + 'T12:00:00Z');
export function fmtDate(iso, opts = { day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!iso) return '';
  return d12(iso.slice(0, 10)).toLocaleDateString('es-ES', { ...opts, timeZone: 'UTC' });
}
export function fmtMonth(iso) { const t = fmtDate(iso, { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); }
export function addDays(iso, n) { const d = d12(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

export function prefersReducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce-motion');
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function store(key, value) {
  try {
    if (value === undefined) return JSON.parse(localStorage.getItem(key));
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { return null; }
  return value;
}
