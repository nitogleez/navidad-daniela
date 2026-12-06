// Panel: Ajustes, Historial (memoria y registro) y Copia de seguridad
import { icon } from '../lib/icons.js';
import { $, esc, fmtDate, toast, todayMadrid } from '../lib/dom.js';
import { CATEGORY_META, categoryMeta } from '../shared/categories.js';
import { inp, area, sel, chk, range, readForm, busy, fmtDateTime } from './core.js';

const DAILY_CATS = CATEGORY_META.filter((c) => !c.special);

export async function renderSettings(adm) {
  const s = await adm.be.get('settings', 1);
  const hours = Array.from({ length: 24 }, (_, h) => [h, `${String(h).padStart(2, '0')}:00`]);
  adm.main.innerHTML = `<h1>Ajustes</h1>
    <p class="lede">Cómo y cuándo se escriben y se publican las cartas. Hora de Madrid.</p>
    <form class="form" id="sf">
      <div class="panel form">
        <h3 style="margin-top:0">Vosotros</h3>
        <div class="grid-3">
          ${inp('reader_name', 'Su nombre', s.reader_name, { required: true })}
          ${inp('writer_name', 'Tu firma', s.writer_name, { help: 'Aparece escrita a mano al final de cada carta. Vacío = sin firma.' })}
          ${inp('project_start_date', 'Primer día del calendario', s.project_start_date, { type: 'date', required: true })}
          ${inp('project_end_date', 'Último día del calendario', s.project_end_date, { type: 'date', help: 'Calendario de adviento: 6 de enero. Vacío = sin final.' })}
        </div>
        ${sel('writer_gender', 'Cuando hablas de ti en las cartas', [['m', 'En masculino (cansado, contento)'], ['f', 'En femenino (cansada, contenta)'], ['n', 'Evitar marcarlo']], s.writer_gender || 'm')}
      </div>
      <div class="panel form">
        <h3 style="margin-top:0">Publicación</h3>
        <div class="grid-3">
          ${sel('publish_mode', 'Modo', [['review', 'Revisión: primero la apruebo yo'], ['auto', 'Automático: se publica si supera las comprobaciones']], s.publish_mode)}
          ${sel('generation_hour', 'Se escribe a partir de las', hours, s.generation_hour)}
          ${sel('publish_hour', 'Se abre para ella a las', hours, s.publish_hour)}
        </div>
        <div class="checks">${chk('generation_enabled', 'Generación automática activada', s.generation_enabled)}${chk('monthly_letter_enabled', 'Recuerdo del mes (el día 1)', s.monthly_letter_enabled)}${chk('use_answers', 'Usar sus respuestas (solo las que ella permitió)', s.use_answers)}</div>
        <p class="muted" style="margin:0">En modo automático, una carta que no supera las comprobaciones nunca se publica sola: se queda pendiente para ti.</p>
      </div>
      <div class="panel form">
        <h3 style="margin-top:0">Variedad</h3>
        <div class="grid-3">
          ${range('question_frequency', 'Cartas con pregunta', s.question_frequency, 0, 0.8, 0.05, '0,25 ≈ una de cada cuatro')}
          ${range('mystery_frequency', 'Sobres misteriosos', s.mystery_frequency, 0, 0.3, 0.01, '0,06 ≈ unos dos al mes')}
          ${range('intimate_level', 'Nivel íntimo', s.intimate_level, 0, 3, 1, '0 = sin coqueteo · 1 = coqueteo · 2 = atracción (siempre elegante)')}
        </div>
        ${chk('distance_relevant', 'Estamos a distancia (activa las cartas sobre la distancia)', s.distance_relevant)}
        <div class="field"><span>Categorías bloqueadas</span>
          <div class="checks">${DAILY_CATS.map((c) => `<label class="check"><input type="checkbox" name="blocked_categories" data-multi value="${c.id}" ${(s.blocked_categories || []).includes(c.id) ? 'checked' : ''}> ${esc(c.label)}</label>`).join('')}</div>
          <small>No saldrán hasta que las desbloquees.</small></div>
        <div class="grid-2">
          ${sel('pause_cat', 'Pausar una categoría temporalmente', [['', '—'], ...DAILY_CATS.map((c) => [c.id, c.label])], '')}
          ${inp('pause_until', 'Hasta el día', '', { type: 'date', min: todayMadrid() })}
        </div>
        ${Object.keys(s.blocked_until || {}).length ? `<div class="tags">${Object.entries(s.blocked_until).map(([k, d]) => `<span class="tag">${esc(categoryMeta(k).label)} hasta ${fmtDate(d)} <button type="button" data-unpause="${k}" aria-label="Quitar pausa" style="background:none;border:0;color:inherit;padding:0 0 0 .3rem">×</button></span>`).join('')}</div>` : ''}
        ${area('extra_instructions', 'Instrucción extra para todas las cartas (opcional)', s.extra_instructions, { rows: 2, placeholder: 'Ej.: nunca hables de su trabajo.' })}
      </div>
      <div class="panel form">
        <h3 style="margin-top:0">Libro del año</h3>
        ${inp('book_unlocked_years', 'Años que ella puede ver ya como libro', (s.book_unlocked_years || []).join(', '), { help: 'Los años terminados se abren solos. Aquí puedes adelantar uno (ej. 2027).' })}
      </div>
      <div><button class="btn btn-gold" type="submit">Guardar ajustes</button></div>
    </form>
    <h2>Notificaciones</h2>
    <div class="panel"><p style="margin-top:0">Ella activa los avisos desde «Más» en su móvil. Aquí puedes comprobar que llegan.</p>
      <div class="row"><button class="btn" type="button" id="tp" data-busy="Enviando…" ${adm.be.aiAvailable ? '' : 'disabled'}>${icon('bell', 'icon-sm')} Enviar aviso de prueba</button>
      <button class="btn" type="button" id="np" data-busy="Enviando…" ${adm.be.aiAvailable ? '' : 'disabled'}>Avisar ahora de lo publicado</button></div></div>
    <h2>Tu contraseña</h2>
    <form class="panel form" id="pw"><div class="grid-2">${inp('password', 'Contraseña nueva', '', { type: 'password', minlength: 10, autocomplete: 'new-password' })}<div class="field" style="align-self:end"><button class="btn" type="submit">Cambiar</button></div></div></form>`;

  const form = $('#sf', adm.main);
  let blockedUntil = { ...(s.blocked_until || {}) };
  form.querySelectorAll('[data-unpause]').forEach((b) => b.addEventListener('click', () => { delete blockedUntil[b.dataset.unpause]; b.closest('.tag').remove(); }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = readForm(form);
    if (v.pause_cat && v.pause_until) blockedUntil[v.pause_cat] = v.pause_until;
    const row = {
      reader_name: v.reader_name || 'Daniela', writer_name: v.writer_name, writer_gender: v.writer_gender || 'm', project_start_date: v.project_start_date, project_end_date: v.project_end_date || null,
      publish_mode: v.publish_mode, generation_hour: +v.generation_hour, publish_hour: +v.publish_hour,
      generation_enabled: v.generation_enabled, monthly_letter_enabled: v.monthly_letter_enabled, use_answers: v.use_answers,
      question_frequency: v.question_frequency, mystery_frequency: v.mystery_frequency, intimate_level: v.intimate_level,
      distance_relevant: v.distance_relevant, blocked_categories: v.blocked_categories || [], blocked_until: blockedUntil,
      extra_instructions: v.extra_instructions,
      book_unlocked_years: (v.book_unlocked_years || '').split(',').map((x) => parseInt(x, 10)).filter((x) => x > 2000 && x < 3000),
    };
    if (row.project_end_date && row.project_end_date < row.project_start_date) return toast('El último día no puede ir antes que el primero.', { error: true });
    if (row.publish_hour < row.generation_hour) return toast('La hora de apertura debería ser igual o posterior a la de escritura.', { error: true });
    if (DAILY_CATS.length - row.blocked_categories.length < 4) return toast('Deja al menos cuatro categorías activas para que haya variedad.', { error: true });
    busy(e.submitter, async () => { adm.settings = await adm.be.update('settings', 1, row); toast('Ajustes guardados.'); adm.refresh(); }).catch(() => {});
  });
  $('#tp', adm.main).addEventListener('click', (e) => busy(e.currentTarget, async () => { const r = await adm.be.ai('test_push'); toast(r.skipped || `Enviado a ${r.sent} ${r.sent === 1 ? 'dispositivo' : 'dispositivos'}.`); }).catch(() => {}));
  $('#np', adm.main).addEventListener('click', (e) => busy(e.currentTarget, async () => { const r = await adm.be.ai('notify'); toast(r.skipped || (r.sent ? 'Aviso enviado.' : 'No había nada nuevo que avisar.')); }).catch(() => {}));
  $('#pw', adm.main).addEventListener('submit', (e) => {
    e.preventDefault();
    const p = e.currentTarget.password.value;
    if (p.length < 10) return toast('Usa al menos 10 caracteres.', { error: true });
    busy(e.submitter, async () => { await adm.be.updatePassword(p); e.target.reset(); toast('Contraseña cambiada.'); }).catch(() => {});
  });
}

export async function renderHistory(adm) {
  const [letters, logs] = await Promise.all([
    adm.be.list('letters', { order: 'letter_date', ascending: false, limit: 400 }),
    adm.be.list('generation_log', { order: 'created_at', ascending: false, limit: 150 }),
  ]);
  const pub = letters.filter((l) => l.status === 'published' && l.body);
  const count = (k) => pub.reduce((m, l) => { const v = l[k] || '—'; m[v] = (m[v] || 0) + 1; return m; }, {});
  const cats = Object.entries(count('category')).sort((a, b) => b[1] - a[1]);
  const lens = pub.map((l) => l.length_words || 0).filter(Boolean);
  adm.main.innerHTML = `<h1>Historial</h1>
    <p class="lede">La memoria que consulta el sistema antes de escribir y el registro de cada ejecución.</p>
    <div class="panel"><p style="margin:0">${pub.length} cartas publicadas${lens.length ? `, de ${Math.min(...lens)} a ${Math.max(...lens)} palabras (media ${Math.round(lens.reduce((a, b) => a + b, 0) / lens.length)})` : ''}.</p>
      ${cats.length ? `<div class="tags" style="margin-top:.7rem">${cats.map(([k, n]) => `<span class="tag">${esc(categoryMeta(k).label)} · ${n}</span>`).join('')}</div>` : ''}</div>
    <h2>Memoria de cartas</h2>
    <table class="table responsive"><thead><tr><th>Fecha</th><th>Tema</th><th>Tipo · estructura</th><th>Empieza / termina</th><th>Similitud</th></tr></thead><tbody>
    ${letters.slice(0, 120).map((l) => `<tr class="click" data-href="#/editor/${l.id}"><td class="num">${fmtDate(l.letter_date, { day: 'numeric', month: 'short' })}</td>
      <td>${esc(l.theme || l.title || '')}<div class="muted">${(l.metaphors || []).map(esc).join(' · ')}</div></td>
      <td class="hide-m">${esc(categoryMeta(l.category || l.kind).label)}<div class="muted">${esc([l.structure, l.target_length, l.emotion].filter(Boolean).join(' · '))}</div></td>
      <td class="hide-m muted">«${esc((l.opening || '').slice(0, 60))}»<br>«${esc((l.closing || '').slice(0, 60))}»</td>
      <td class="num hide-m">${l.similarity_max != null ? Math.round(l.similarity_max * 100) + ' %' : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Aún no hay cartas.</td></tr>'}
    </tbody></table>
    <h2>Registro de generación</h2>
    <ul class="list log">${logs.map((g) => `<li><span class="lv ${g.level}">${g.level === 'error' ? 'Error' : g.level === 'warn' ? 'Aviso' : 'Info'}</span> <span class="muted">${fmtDateTime(g.created_at)}${g.letter_date ? ` · carta del ${fmtDate(g.letter_date)}` : ''}${g.trigger ? ` · ${esc(g.trigger)}` : ''}</span>
      <p>${esc(g.message)}</p>${g.details ? `<details><summary>Detalles</summary><pre>${esc(JSON.stringify(g.details, null, 2))}</pre></details>` : ''}</li>`).join('') || '<li class="muted">Sin entradas todavía.</li>'}</ul>`;
  adm.main.querySelectorAll('tr[data-href]').forEach((tr) => tr.addEventListener('click', () => adm.go(tr.dataset.href)));
}

const TABLES = ['settings', 'writing_profile', 'writing_samples', 'memories', 'memory_photos', 'letters', 'letter_states', 'answers', 'secrets', 'special_dates', 'generation_log'];
export async function renderBackup(adm) {
  adm.main.innerHTML = `<h1>Copia de seguridad</h1>
    <p class="lede">Descarga todo el contenido (cartas, recuerdos, respuestas, ajustes) en un archivo JSON. Guárdalo en un sitio privado: contiene vuestras cosas.</p>
    <div class="panel"><button class="btn btn-gold" type="button" id="dl" data-busy="Preparando…">${icon('download', 'icon-sm')} Descargar copia</button>
    <p class="muted" style="margin:.9rem 0 0">Las fotos y audios no van dentro del archivo; están en el almacenamiento privado de Supabase. Para una copia completa de la base de datos, mira el apartado «Copias de seguridad» del README.</p></div>`;
  $('#dl', adm.main).addEventListener('click', (e) => busy(e.currentTarget, async () => {
    const out = { exported_at: new Date().toISOString(), project: '365 días para ti' };
    if (adm.be.exportAll) Object.assign(out, adm.be.exportAll());
    else for (const t of TABLES) {
      const single = t === 'settings' || t === 'writing_profile';
      out[t] = single ? await adm.be.get(t, 1) : await adm.be.list(t, { order: t === 'letter_states' ? 'letter_id' : 'created_at', limit: 10000 });
    }
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `365-dias-copia-${todayMadrid()}.json` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Copia descargada.');
  }).catch(() => {}));
}

