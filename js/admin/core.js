// Utilidades del panel: campos de formulario, lectura de formularios, fechas.
import { esc, toast } from '../lib/dom.js';

export const STATUS_LABEL = { draft: 'Borrador', pending_review: 'Pendiente', published: 'Publicada', rejected: 'Descartada', failed: 'Falló' };
export const PLACE_LABEL = {
  luna: 'El corazoncito de arriba (portada)', estrella_fugaz: 'El corazón que cruza volando (portada)', sobre_largo: 'Mantener pulsado el sobre',
  final_archivo: 'Final del archivo', firma: 'La firma de una carta',
};

const attrs = (o = {}) => Object.entries(o).filter(([, v]) => v !== false && v != null).map(([k, v]) => (v === true ? k : `${k}="${esc(v)}"`)).join(' ');

export function inp(name, label, value = '', { type = 'text', help = '', ...rest } = {}) {
  return `<label class="field"><span>${label}</span><input class="input" name="${name}" type="${type}" value="${esc(value ?? '')}" ${attrs(rest)}>${help ? `<small>${help}</small>` : ''}</label>`;
}
export function area(name, label, value = '', { help = '', cls = '', ...rest } = {}) {
  return `<label class="field"><span>${label}</span><textarea class="textarea ${cls}" name="${name}" ${attrs(rest)}>${esc(value ?? '')}</textarea>${help ? `<small>${help}</small>` : ''}</label>`;
}
export function sel(name, label, options, value, { help = '', ...rest } = {}) {
  return `<label class="field"><span>${label}</span><select class="select" name="${name}" ${attrs(rest)}>${options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>${help ? `<small>${help}</small>` : ''}</label>`;
}
export function chk(name, label, checked) {
  return `<label class="check"><input type="checkbox" name="${name}" ${checked ? 'checked' : ''}> ${label}</label>`;
}
export function range(name, label, value, min, max, step = 1, help = '') {
  return `<label class="field"><span>${label}</span><span class="range-row"><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${esc(value)}" oninput="this.nextElementSibling.textContent=this.value"><output class="tabular">${esc(value)}</output></span>${help ? `<small>${help}</small>` : ''}</label>`;
}
// Lista separada por comas o líneas
export function listInp(name, label, arr = [], help = '') {
  return `<label class="field"><span>${label}</span><textarea class="textarea" name="${name}" data-list rows="2" style="min-height:70px">${esc((arr || []).join('\n'))}</textarea><small>${help || 'Una por línea.'}</small></label>`;
}

export function readForm(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox') {
      if (el.dataset.multi !== undefined) { out[el.name] = out[el.name] || []; if (el.checked) out[el.name].push(el.value); }
      else out[el.name] = el.checked;
      continue;
    }
    if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; continue; }
    if (el.dataset.list !== undefined) { out[el.name] = el.value.split(/\n|,/).map((s) => s.trim()).filter(Boolean); continue; }
    if (el.type === 'number' || el.type === 'range') { out[el.name] = el.value === '' ? null : Number(el.value); continue; }
    if (el.multiple) { out[el.name] = [...el.selectedOptions].map((o) => o.value); continue; }
    out[el.name] = el.value.trim() === '' ? null : el.value.trim();
  }
  return out;
}

export async function busy(btn, fn) {
  const label = btn?.innerHTML;
  if (btn) { btn.setAttribute('aria-busy', 'true'); btn.innerHTML = '<span class="spinner" style="width:16px;height:16px"></span> ' + (btn.dataset.busy || 'Un momento…'); }
  try { return await fn(); } catch (e) {
    toast(e.message || 'Algo ha fallado.', { error: true, ms: 6000 });
    throw e;
  } finally { if (btn) { btn.removeAttribute('aria-busy'); btn.innerHTML = label; } }
}

// Fecha + hora de Madrid → ISO en UTC (tiene en cuenta horario de verano)
export function madridToUtcISO(dateStr, hour = 8, minute = 0) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const wanted = Date.parse(`${dateStr}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`);
  let guess = new Date(wanted);
  for (let i = 0; i < 3; i++) {
    const p = Object.fromEntries(fmt.formatToParts(guess).map((x) => [x.type, x.value]));
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    const diff = wanted - asUtc;
    if (!diff) break;
    guess = new Date(guess.getTime() + diff);
  }
  return guess.toISOString();
}
// ISO UTC → valor para <input type="datetime-local"> en hora de Madrid
export function toMadridLocalInput(iso) {
  if (!iso) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function fromMadridLocalInput(v) {
  if (!v) return null;
  const [d, t] = v.split('T');
  const [h, m] = t.split(':').map(Number);
  return madridToUtcISO(d, h, m);
}
export function fmtDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function countWords(t = '') { return (String(t).match(/[\p{L}\p{N}]+/gu) || []).length; }

// Redimensiona una foto en el navegador antes de subirla (WebP, máx. 1600 px)
export async function resizeImage(file, max = 1600, quality = 0.82) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error('No se ha podido leer la imagen.');
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  const blob = await new Promise((r) => c.toBlob(r, 'image/webp', quality));
  return { blob, width: w, height: h };
}

export function confirmDanger(msg) { return window.confirm(msg); }
