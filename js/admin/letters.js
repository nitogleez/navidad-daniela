// Panel: Hoy (revisión), Cartas, Editor y Escribir/Generar
import { icon } from '../lib/icons.js';
import { $, $$, esc, fmtDate, toast, todayMadrid, addDays, paragraphsHtml } from '../lib/dom.js';
import { CATEGORY_META, categoryMeta, KIND_LABEL } from '../shared/categories.js';
import { inp, area, sel, chk, readForm, busy, madridToUtcISO, toMadridLocalInput, fromMadridLocalInput, fmtDateTime, countWords, STATUS_LABEL, confirmDanger } from './core.js';

const CAT_OPTIONS = CATEGORY_META.filter((c) => !['special', 'future', 'monthly'].includes(c.id)).map((c) => [c.id, c.label]);

function pill(status) { return `<span class="pill ${status}">${STATUS_LABEL[status] || status}</span>`; }
function catPill(id) { if (!id) return ''; const c = categoryMeta(id); return `<span class="pill" style="--c:${c.color}"><i></i>${esc(c.label)}</span>`; }

function qualityHtml(q) {
  if (!q) return '<p class="muted">Sin comprobaciones guardadas (carta escrita a mano). Puedes pasarlas con «Comprobar».</p>';
  const items = (q.issues || []).map((i) => `<div class="i ${i.level}">${icon(i.level === 'error' ? 'alert' : 'eye')}<span>${esc(i.message)}</span></div>`).join('');
  return `<div class="quality">${q.ok ? `<div class="i ok">${icon('check')}<span>Supera las comprobaciones${q.score != null ? ` (puntuación ${q.score})` : ''}.</span></div>` : ''}${items}</div>`;
}

function metaHtml(l) {
  const rows = [
    ['Tipo', categoryMeta(l.category || l.kind).label], ['Emoción', l.emotion], ['Intensidad', l.intensity], ['Longitud', l.length_words ? `${l.length_words} palabras` : null],
    ['Estructura', l.structure], ['Inicio', l.intro_type], ['Final', l.ending_type], ['Punto de vista', l.pov],
    ['Similitud máx.', l.similarity_max != null ? `${Math.round(l.similarity_max * 100)} %` : null], ['Tema', l.theme], ['Intentos', l.attempts || null],
  ].filter(([, v]) => v != null && v !== '');
  return `<div class="meta-grid">${rows.map(([k, v]) => `<div><span>${k}</span>${esc(v)}</div>`).join('')}</div>`;
}

function previewHtml(l) {
  return `<div class="preview">${l.title ? `<h3>${esc(l.title)}</h3>` : ''}${paragraphsHtml(l.body)}${l.question ? `<p class="q">Pregunta para ella: ${esc(l.question)}</p>` : ''}</div>`;
}

export async function approve(adm, l) {
  if (l.quality && l.quality.ok === false && !confirmDanger('Esta carta no superó todas las comprobaciones. ¿Publicarla igualmente? (Lo has revisado tú, así que puedes.)')) return false;
  if (!l.body?.trim()) { toast('La carta está vacía.', { error: true }); return false; }
  const publishAt = l.publish_at || madridToUtcISO(l.letter_date, adm.settings.publish_hour ?? 8);
  await adm.be.update('letters', l.id, { status: 'published', published_at: new Date().toISOString(), publish_at: publishAt });
  if (adm.be.aiAvailable && new Date(publishAt) <= new Date()) adm.be.ai('notify').catch(() => {});
  toast(new Date(publishAt) <= new Date() ? 'Publicada. Ya puede leerla.' : `Aprobada. Se abrirá el ${fmtDateTime(publishAt)}.`);
  return true;
}

// ------------------------------------------------------------------
// HOY
// ------------------------------------------------------------------
export async function renderToday(adm) {
  const today = todayMadrid();
  const [pending, todayRows, errors, answers] = await Promise.all([
    adm.be.list('letters', { eq: { status: 'pending_review' }, order: 'letter_date', ascending: true }),
    adm.be.list('letters', { eq: { letter_date: today, kind: 'daily' } }),
    adm.be.list('generation_log', { eq: { level: 'error' }, limit: 5 }),
    adm.be.list('answers', { limit: 50 }),
  ]);
  const t = todayRows.find((x) => x.status !== 'rejected');
  let seen = '';
  try { seen = localStorage.getItem('d365-answers-seen') || ''; } catch { /* sin almacenamiento */ }
  const newAnswers = answers.filter((a) => (a.updated_at || a.created_at) > seen).length;
  const st = adm.settings;
  let status;
  const outside = today < st.project_start_date || (st.project_end_date && today > st.project_end_date);
  if (!t && outside) status = 'Hoy no toca carta: estás fuera de las fechas del calendario. Puedes ir dejando preparadas las del próximo.';
  else if (!t) status = `Todavía no hay carta para hoy. ${st.generation_enabled ? `Se genera sola a partir de las ${String(st.generation_hour).padStart(2, '0')}:00.` : 'Escríbela tú o impórtala desde «Escribir».'}`;
  else if (t.status === 'published') status = `La carta de hoy, «${esc(t.title)}», está publicada${t.publish_at && new Date(t.publish_at) > new Date() ? ` y se abre a las ${fmtDateTime(t.publish_at).split(', ').pop()}` : ''}.`;
  else if (t.status === 'pending_review') status = `La carta de hoy espera tu revisión. Hasta que la apruebes, ${esc(st.reader_name)} no la verá.`;
  else if (t.status === 'failed') status = 'La generación de hoy ha fallado. Se reintentará en la próxima hora; también puedes escribirla tú.';
  else status = `La carta de hoy está en ${STATUS_LABEL[t.status].toLowerCase()}.`;

  adm.main.innerHTML = `<h1>Hoy</h1>
    <p class="lede">${fmtDate(today)} · ${st.project_end_date && today > st.project_end_date ? 'Calendario cerrado' : today < st.project_start_date ? 'El calendario aún no ha empezado' : `Día ${Math.max(1, Math.round((Date.parse(today) - Date.parse(st.project_start_date)) / 864e5) + 1)}${st.project_end_date ? ` de ${Math.round((Date.parse(st.project_end_date) - Date.parse(st.project_start_date)) / 864e5) + 1}` : ''}`} · Modo ${st.publish_mode === 'auto' ? 'automático' : 'revisión'}</p>
    <div class="panel"><p style="margin:0 0 .9rem">${status}</p>
      <div class="row">
        ${!t && adm.be.aiAvailable ? `<button class="btn btn-gold" type="button" id="gen-today" data-busy="Escribiendo…">${icon('wand', 'icon-sm')} Generar la de hoy ahora</button>` : ''}
        ${!t ? `<a class="btn" href="#/editor/nueva?kind=daily&date=${today}">${icon('pen', 'icon-sm')} Escribirla yo</a>` : `<a class="btn" href="#/editor/${t.id}">${icon('pen', 'icon-sm')} Abrir la de hoy</a>`}
        ${newAnswers ? `<a class="btn" href="#/respuestas">${icon('quote', 'icon-sm')} ${newAnswers === 1 ? 'Una respuesta nueva' : `${newAnswers} respuestas nuevas`}</a>` : ''}
      </div></div>
    ${errors.length ? `<h2>Últimos errores</h2><ul class="list log">${errors.map((e) => `<li><span class="lv error">Error</span> <span class="muted">${fmtDateTime(e.created_at)}</span><p>${esc(e.message)}</p></li>`).join('')}</ul><p class="muted"><a href="#/historial">Ver todo el registro</a></p>` : ''}
    <h2>Pendientes de revisión ${pending.length ? `<span class="muted">(${pending.length})</span>` : ''}</h2>
    ${pending.length ? pending.map((l) => `<div class="panel" data-id="${l.id}">
        <div class="row" style="margin-bottom:.8rem"><b class="tabular">${fmtDate(l.letter_date)}</b>${catPill(l.category || l.kind)}${l.is_mystery ? '<span class="pill">Sobre misterioso</span>' : ''}${l.kind !== 'daily' ? `<span class="pill">${esc(KIND_LABEL[l.kind])}</span>` : ''}</div>
        ${previewHtml(l)}
        ${qualityHtml(l.quality)}
        ${metaHtml(l)}
        <div class="row" style="margin-top:1rem">
          <button class="btn btn-gold" type="button" data-approve>${icon('check', 'icon-sm')} Aprobar</button>
          <a class="btn" href="#/editor/${l.id}">${icon('pen', 'icon-sm')} Editar</a>
          ${adm.be.aiAvailable && l.kind !== 'special' ? `<button class="btn" type="button" data-regen data-busy="Reescribiendo…">${icon('refresh', 'icon-sm')} Otra versión</button>` : ''}
          <span class="spacer"></span>
          <button class="btn btn-quiet btn-danger" type="button" data-reject>Descartar</button>
        </div>
        ${adm.be.aiAvailable && l.kind !== 'special' ? `<details style="margin-top:.8rem"><summary>Otra versión con indicaciones</summary><div class="form" style="margin-top:.8rem">${area('notes', 'Qué quieres que cambie', '', { rows: 2, placeholder: 'Más corta, menos romántica, que hable de…' })}<div><button class="btn" type="button" data-regen-notes data-busy="Reescribiendo…">Reescribir</button></div></div></details>` : ''}
      </div>`).join('') : '<p class="muted">No hay nada pendiente.</p>'}`;

  $('#gen-today', adm.main)?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
    const r = await adm.be.ai('generate', { kind: 'daily', date: today });
    toast(r.skipped ? r.reason : 'Carta escrita. Revísala abajo.');
    adm.refresh();
  }).catch(() => {}));
  $$('[data-id]', adm.main).forEach((box) => {
    const l = pending.find((x) => x.id === box.dataset.id);
    $('[data-approve]', box).addEventListener('click', async () => { if (await approve(adm, l)) adm.refresh(); });
    $('[data-reject]', box).addEventListener('click', async () => {
      if (!confirmDanger('¿Descartar esta carta? Seguirá en el historial como descartada y el sistema podrá generar otra para ese día.')) return;
      await adm.be.update('letters', l.id, { status: 'rejected' });
      toast('Descartada.'); adm.refresh();
    });
    const regen = (btn, notes) => busy(btn, async () => {
      await adm.be.ai('regenerate', { letterId: l.id, adminNotes: notes || '' });
      toast('Nueva versión lista.'); adm.refresh();
    }).catch(() => {});
    $('[data-regen]', box)?.addEventListener('click', (e) => regen(e.currentTarget));
    $('[data-regen-notes]', box)?.addEventListener('click', (e) => regen(e.currentTarget, $('textarea[name=notes]', box).value));
  });
}

// ------------------------------------------------------------------
// CARTAS
// ------------------------------------------------------------------
const filters = { status: '', kind: '', month: '' };

// Acciones en bloque sobre varias cartas a la vez
const BULK = [
  { id: 'publish', label: 'Publicar', icon: 'check', cls: 'btn-gold' },
  { id: 'pending_review', label: 'Pasar a pendiente', icon: 'eye' },
  { id: 'draft', label: 'Pasar a borrador', icon: 'pen' },
  { id: 'export', label: 'Descargar', icon: 'download' },
  { id: 'delete', label: 'Borrar', icon: 'trash', cls: 'btn-danger' },
];

async function runBulk(adm, action, letters) {
  const n = letters.length;
  const pl = (x) => (x === 1 ? 'carta' : 'cartas');
  if (action === 'export') {
    const txt = letters.slice().sort((a, b) => a.letter_date.localeCompare(b.letter_date)).map((l) =>
      `${fmtDate(l.letter_date)}\n${(l.title || '(sin título)').toUpperCase()}\n\n${(l.body || '').trim()}${l.question ? `\n\nPregunta: ${l.question}` : ''}`).join('\n\n\n— — —\n\n\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' }));
    a.download = `cartas-${todayMadrid()}.txt`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(`${n} ${pl(n)} descargadas en un archivo de texto.`);
    return false;
  }
  if (action === 'delete') {
    if (!confirmDanger(`¿Borrar ${n} ${pl(n)} para siempre? También se borran sus respuestas y si ella las abrió. No se puede deshacer.`)) return false;
    for (const l of letters) await adm.be.remove('letters', l.id);
    toast(`${n} ${pl(n)} borradas.`);
    return true;
  }
  if (action === 'publish') {
    const ok = letters.filter((l) => l.body?.trim());
    const now = new Date().toISOString();
    for (const l of ok) {
      if (l.status === 'published') continue;
      await adm.be.update('letters', l.id, { status: 'published', published_at: now, publish_at: l.publish_at || madridToUtcISO(l.letter_date, adm.settings.publish_hour ?? 8) });
    }
    const skipped = n - ok.length;
    toast(`Publicadas. Cada una se abre en su día.${skipped ? ` ${skipped} vacías no se han publicado.` : ''}`);
    return true;
  }
  const label = action === 'draft' ? 'borrador' : 'pendiente';
  if (action === 'draft' || action === 'pending_review') {
    const live = letters.filter((l) => l.status === 'published').length;
    if (live && !confirmDanger(`${live} de estas ${pl(live)} ya están publicadas: dejarán de verse en su web hasta que las vuelvas a publicar. ¿Seguir?`)) return false;
    for (const l of letters) await adm.be.update('letters', l.id, { status: action });
    toast(`${n} ${pl(n)} pasadas a ${label}.`);
    return true;
  }
  return false;
}

export async function renderLetters(adm) {
  const [rows, readers] = await Promise.all([
    adm.be.list('letters', { select: '*, letter_states(user_id, opened_at, favorite)', order: 'letter_date', ascending: false, limit: 1000 }),
    adm.be.list('profiles', { select: 'id, role', eq: { role: 'reader' }, order: 'created_at' }).catch(() => []),
  ]);
  const readerIds = new Set(readers.map((r) => r.id));
  const picked = new Set();
  let selecting = false;
  let skipClick = false; // el clic que llega al soltar tras mantener pulsado no debe deshacer la selección
  adm.main.innerHTML = `<div class="row"><h1>Cartas</h1><span class="spacer"></span><a class="btn btn-gold" href="#/escribir">${icon('plus', 'icon-sm')} Nueva</a></div>
    <p class="lede">${rows.length} en total. Toca una para editarla, programarla o borrarla. «Ella» indica si ${esc(adm.settings.reader_name)} ya la ha abierto; lo que abras tú desde su web no cuenta.</p>
    <form class="grid-3" id="flt" style="margin-bottom:1rem">
      ${sel('status', 'Estado', [['', 'Todos'], ...Object.entries(STATUS_LABEL)], filters.status)}
      ${sel('kind', 'Tipo', [['', 'Todos'], ...Object.entries(KIND_LABEL)], filters.kind)}
      ${inp('month', 'Mes', filters.month, { type: 'month' })}
    </form>
    <p class="muted sel-hint" style="margin:0 0 .8rem">Mantén pulsada una carta para seleccionar varias.</p>
    <table class="table responsive" id="tbl"><thead><tr><th class="ck" hidden></th><th>Fecha</th><th>Título</th><th>Tipo</th><th>Estado</th><th>Ella</th></tr></thead><tbody id="tb"></tbody></table>
    <div class="bulk-bar" id="bulk" hidden role="region" aria-label="Acciones con las cartas seleccionadas">
      <div class="bulk-in">
        <div class="bulk-top">
          <b id="bulk-n">0 seleccionadas</b>
          <button class="btn btn-sm" type="button" id="sel-all">Seleccionar todas</button>
          <button class="btn btn-sm btn-quiet" type="button" id="bulk-x">Cancelar</button>
        </div>
        <div class="bulk-actions">${BULK.map((b) => `<button class="btn btn-sm ${b.cls || ''}" type="button" data-bulk="${b.id}">${icon(b.icon, 'icon-sm')} ${b.label}</button>`).join('')}</div>
      </div>
    </div>`;
  const tb = $('#tb', adm.main), bar = $('#bulk', adm.main);
  const shown = () => rows.filter((l) => (!filters.status || l.status === filters.status) && (!filters.kind || l.kind === filters.kind) && (!filters.month || l.letter_date.startsWith(filters.month)));
  const sync = () => {
    const f = shown();
    const n = picked.size;
    $('#bulk-n', adm.main).textContent = n === 1 ? '1 seleccionada' : `${n} seleccionadas`;
    $$('[data-bulk]', bar).forEach((b) => { b.disabled = n === 0; });
    bar.hidden = !selecting;
    $('#tbl', adm.main).classList.toggle('selecting', selecting);
    $('th.ck', adm.main).hidden = !selecting;
    const all = f.length > 0 && f.every((l) => picked.has(l.id));
    $('#sel-all', adm.main).textContent = all ? 'Quitar todas' : 'Seleccionar todas';
    $('.sel-hint', adm.main).hidden = selecting;
    $$('tr[data-id]', tb).forEach((tr) => {
      const on = picked.has(tr.dataset.id);
      tr.classList.toggle('picked', on);
      tr.setAttribute('aria-selected', String(on));
      const c = $('input[type=checkbox]', tr); if (c) c.checked = on;
    });
  };
  const draw = () => {
    const f = shown();
    tb.innerHTML = f.map((l) => {
      const s = (l.letter_states || []).find((x) => !x.user_id || readerIds.has(x.user_id));
      return `<tr class="click" data-id="${l.id}" data-href="#/editor/${l.id}">
        <td class="ck"${selecting ? '' : ' hidden'}><input type="checkbox" aria-label="Seleccionar ${esc(l.title || 'carta')}"></td>
        <td class="num">${fmtDate(l.letter_date, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
        <td class="t">${esc(l.title || '(sin título)')}${l.is_mystery ? ' <span class="muted">· misterio</span>' : ''}${l.unlock_type !== 'none' ? ' <span class="muted">· sellada</span>' : ''}</td>
        <td class="hide-m">${catPill(l.category || l.kind)}</td><td class="st">${pill(l.status)}</td>
        <td class="hide-m muted">${s?.opened_at ? 'Leída' : (l.status === 'published' ? 'Sin abrir' : '')}${s?.favorite ? ' · favorita' : ''}</td></tr>`;
    }).join('') || `<tr><td colspan="6" class="muted">No hay cartas con estos filtros.</td></tr>`;
    $$('tr[data-id]', tb).forEach((tr) => {
      // Mantener pulsada una carta entra en modo selección con esa carta marcada
      let timer = 0, x0 = 0, y0 = 0;
      const stop = () => { clearTimeout(timer); tr.classList.remove('holding'); };
      tr.addEventListener('pointerdown', (e) => {
        skipClick = false;
        if (e.button > 0 || selecting) return;
        x0 = e.clientX; y0 = e.clientY;
        tr.classList.add('holding');
        timer = setTimeout(() => {
          skipClick = true; tr.classList.remove('holding');
          selecting = true; picked.add(tr.dataset.id);
          try { navigator.vibrate?.(15); } catch { /* nada */ }
          draw();
        }, 480);
      });
      tr.addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10) stop(); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => tr.addEventListener(ev, stop));
      tr.addEventListener('contextmenu', (e) => e.preventDefault());
      tr.addEventListener('click', (e) => {
        if (skipClick) { skipClick = false; e.preventDefault(); return; }
        if (!selecting) { adm.go(tr.dataset.href); return; }
        const id = tr.dataset.id;
        if (e.target.matches('input[type=checkbox]') ? !e.target.checked : picked.has(id)) picked.delete(id); else picked.add(id);
        if (!picked.size) selecting = false;
        draw();
      });
    });
    sync();
  };
  $('#flt', adm.main).addEventListener('input', (e) => {
    Object.assign(filters, readForm(e.currentTarget)); Object.keys(filters).forEach((k) => { filters[k] = filters[k] || ''; });
    const ids = new Set(shown().map((l) => l.id)); [...picked].forEach((id) => { if (!ids.has(id)) picked.delete(id); });
    draw();
  });
  $('#sel-all', adm.main).addEventListener('click', () => {
    const f = shown();
    const all = f.length > 0 && f.every((l) => picked.has(l.id));
    selecting = true;
    if (all) picked.clear(); else f.forEach((l) => picked.add(l.id));
    draw();
  });
  $('#bulk-x', adm.main).addEventListener('click', () => { selecting = false; picked.clear(); draw(); });
  $$('[data-bulk]', bar).forEach((b) => b.addEventListener('click', async () => {
    const chosen = rows.filter((l) => picked.has(l.id));
    if (!chosen.length) return;
    $$('[data-bulk]', bar).forEach((x) => { x.disabled = true; });
    b.setAttribute('aria-busy', 'true');
    try {
      if (await runBulk(adm, b.dataset.bulk, chosen)) { adm.refresh(); return; }
    } catch (err) {
      toast(err.message || 'No se ha podido completar. Algunas cartas pueden haber cambiado ya.', { error: true });
      adm.refresh(); return;
    } finally { b.removeAttribute('aria-busy'); }
    sync();
  }));
  draw();
}

// ------------------------------------------------------------------
// EDITOR
// ------------------------------------------------------------------
export async function renderEditor(adm, id, params) {
  const isNew = id === 'nueva';
  const memories = await adm.be.list('memories', { order: 'created_at' });
  let l;
  if (isNew) {
    const kind = params.get('kind') || 'daily';
    l = { kind, letter_date: params.get('date') || todayMadrid(), status: 'draft', title: '', body: '', teaser: '', question: '', category: kind === 'future' ? 'carta_futuro' : null, unlock_type: 'none', is_mystery: false, memory_ids: [], future_from_label: kind === 'future' ? 'Desde dentro de un año' : null, generated_by: 'manual' };
  } else {
    l = await adm.be.get('letters', id);
    if (!l) { adm.main.innerHTML = '<p>Esta carta ya no existe.</p>'; return; }
  }
  const catOpts = [['', '—'], ...CAT_OPTIONS];

  adm.main.innerHTML = `<div class="row"><a class="btn btn-quiet" href="#/cartas" style="margin-left:-.9rem">${icon('back', 'icon-sm')} Cartas</a></div>
    <div class="row"><h1>${isNew ? `Nueva ${KIND_LABEL[l.kind].toLowerCase()}` : 'Editar carta'}</h1>${isNew ? '' : pill(l.status)}</div>
    <form class="editor" id="ed" novalidate>
      <div class="form">
        ${inp('title', 'Título', l.title, { required: true, maxlength: 80 })}
        <label class="field"><span>Carta</span><textarea class="textarea letter" name="body" required>${esc(l.body)}</textarea><small class="wordcount" id="wc"></small></label>
        ${inp('teaser', 'Frase de portada', l.teaser, { maxlength: 110, help: 'Lo que verá encima del sobre. Que despierte curiosidad sin contar nada.' })}
        ${inp('question', 'Pregunta para ella (opcional)', l.question, { maxlength: 160 })}
        ${l.quality || !isNew ? `<div class="panel"><div class="row"><b>Comprobaciones</b><span class="spacer"></span>${adm.be.aiAvailable ? '<button class="btn btn-sm" type="button" id="check" data-busy="Comprobando…">Comprobar</button>' : ''}</div><div id="q">${qualityHtml(l.quality)}</div>${metaHtml(l)}</div>` : ''}
      </div>
      <aside>
        <div class="panel form">
          ${inp('letter_date', 'Fecha', l.letter_date, { type: 'date', required: true })}
          ${l.kind === 'daily' ? sel('category', 'Tipo de carta', catOpts, l.category) : ''}
          ${l.kind === 'future' ? inp('future_from_label', 'Desde cuándo escribe', l.future_from_label, { help: 'Por ejemplo: «Desde dentro de un año».' }) : ''}
          <label class="field"><span>Se abre a partir de</span><input class="input" type="datetime-local" name="publish_at" value="${toMadridLocalInput(l.publish_at)}"><small>Hora de Madrid. Vacío = a las ${String(adm.settings.publish_hour).padStart(2, '0')}:00 de su fecha.</small></label>
          ${l.kind === 'daily' ? chk('is_mystery', 'Sobre misterioso', l.is_mystery) : ''}
          ${l.kind === 'special' ? `${sel('unlock_type', 'Cómo se abre', [['none', 'Solo por fecha'], ['tap', 'Manteniendo pulsado el lacre'], ['word', 'Con una palabra']], l.unlock_type)}
            ${inp('unlock_hint', 'Pista que verá', l.unlock_hint, { maxlength: 140 })}
            ${inp('unlock_word', 'Palabra (no distingue mayúsculas ni tildes)', '', { autocomplete: 'off', help: l.unlock_answer_hash ? 'Ya hay una guardada; escribe otra solo si quieres cambiarla.' : '' })}
            ${inp('envelope_color', 'Color del lacre', l.envelope_color || '#8e3b2f', { type: 'color' })}` : ''}
        </div>
        <div class="panel form">
          <label class="field"><span>Recuerdos relacionados</span><select class="select" name="memory_ids" multiple size="5" style="min-height:120px">${memories.map((m) => `<option value="${m.id}" ${(l.memory_ids || []).includes(m.id) ? 'selected' : ''}>${esc(m.title)}</option>`).join('')}</select><small>Sus fotos (si son visibles para ella) aparecerán con la carta.</small></label>
          <label class="field"><span>Audio (opcional)</span><input class="input" type="file" name="audio" accept="audio/*"><small>${l.audio_path ? 'Ya tiene un audio. Sube otro para reemplazarlo.' : 'Una nota de voz tuya, si quieres que pueda escucharla.'}</small></label>
          ${l.audio_path ? chk('remove_audio', 'Quitar el audio actual', false) : ''}
          ${area('admin_note', 'Nota para ti', l.admin_note, { rows: 2, style: 'min-height:60px' })}
        </div>
        <div class="panel" style="display:grid;gap:.5rem">
          <button class="btn btn-gold" type="submit" data-action="publish">${icon('check', 'icon-sm')} ${l.status === 'published' ? 'Guardar' : 'Guardar y aprobar'}</button>
          ${l.status !== 'published' ? '<button class="btn" type="submit" data-action="save">Guardar sin publicar</button>' : '<button class="btn" type="submit" data-action="unpublish">Retirar (volver a pendiente)</button>'}
          ${!isNew && adm.be.aiAvailable && l.kind !== 'special' ? `<button class="btn" type="button" id="regen" data-busy="Reescribiendo…">${icon('refresh', 'icon-sm')} Otra versión con IA</button>` : ''}
          ${!isNew ? `<button class="btn btn-quiet btn-danger" type="button" id="del">${icon('trash', 'icon-sm')} Borrar carta</button>` : ''}
        </div>
      </aside>
    </form>`;

  const form = $('#ed', adm.main);
  const wc = $('#wc', adm.main);
  const upd = () => { wc.textContent = `${countWords(form.body.value)} palabras`; };
  form.body.addEventListener('input', upd); upd();

  let action = 'save';
  $$('[data-action]', form).forEach((b) => b.addEventListener('click', () => { action = b.dataset.action; }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter;
    const v = readForm(form);
    if (!v.title || !v.body) { toast('Falta el título o el texto.', { error: true }); return; }
    if (!v.letter_date) { toast('Falta la fecha.', { error: true }); return; }
    const sentences = v.body.split(/(?<=[.!?…])\s+|\n+/).filter((s) => /\p{L}/u.test(s));
    const row = {
      title: v.title, body: v.body, teaser: v.teaser, question: v.question, letter_date: v.letter_date,
      length_words: countWords(v.body), opening: (sentences[0] || '').slice(0, 300), closing: (sentences[sentences.length - 1] || '').slice(0, 300),
      publish_at: fromMadridLocalInput(v.publish_at) || madridToUtcISO(v.letter_date, adm.settings.publish_hour ?? 8),
      memory_ids: v.memory_ids || [], admin_note: v.admin_note,
    };
    if (l.kind === 'daily') { row.category = v.category; row.is_mystery = !!v.is_mystery; }
    if (l.kind === 'future') row.future_from_label = v.future_from_label;
    if (l.kind === 'special') {
      row.unlock_type = v.unlock_type; row.unlock_hint = v.unlock_hint; row.envelope_color = v.envelope_color;
      if (v.unlock_word) { row.unlock_answer_hash = await adm.be.hashWord(v.unlock_word); if (adm.be.mode === 'demo') row._plain_word = v.unlock_word; }
      if (row.unlock_type === 'word' && !row.unlock_answer_hash && !l.unlock_answer_hash) { toast('Escribe la palabra que la abre.', { error: true }); return; }
    }
    if (!isNew && l.generated_by === 'ai' && v.body !== l.body) row.generated_by = 'ai_edited';
    await busy(btn, async () => {
      let saved;
      if (isNew) saved = await adm.be.insert('letters', { ...row, kind: l.kind, status: 'pending_review', generated_by: 'manual' });
      else saved = await adm.be.update('letters', l.id, row);
      const sid = saved?.id || l.id;
      const file = form.audio?.files?.[0];
      if (file) {
        if (file.size > 10 * 1024 * 1024) throw new Error('El audio pasa de 10 MB.');
        const ext = (file.name.split('.').pop() || 'm4a').toLowerCase().replace(/[^a-z0-9]/g, '');
        const path = await adm.be.upload(`audio/${sid}-${Date.now()}.${ext}`, file, file.type || 'audio/mp4');
        if (l.audio_path) await adm.be.removeFile(l.audio_path).catch(() => {});
        await adm.be.update('letters', sid, { audio_path: path });
      } else if (v.remove_audio && l.audio_path) {
        await adm.be.removeFile(l.audio_path).catch(() => {});
        await adm.be.update('letters', sid, { audio_path: null });
      }
      const fresh = await adm.be.get('letters', sid);
      if (action === 'publish') await approve(adm, fresh);
      else if (action === 'unpublish') { await adm.be.update('letters', sid, { status: 'pending_review', notified_at: null }); toast('Retirada. Ya no la ve.'); }
      else toast('Guardada.');
      adm.go(`#/editor/${sid}`, true);
    }).catch((err) => { if (/duplicate|unique|Ya hay/i.test(err.message)) toast('Ya hay una carta diaria ese día. Cambia la fecha o edita la que existe.', { error: true }); });
  });

  $('#check', adm.main)?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
    const r = await adm.be.ai('check', { letter: { id: l.id, title: form.title.value, body: form.body.value, question: form.question.value } });
    $('#q', adm.main).innerHTML = qualityHtml(r.quality);
  }).catch(() => {}));
  $('#regen', adm.main)?.addEventListener('click', (e) => {
    const notes = prompt('¿Algo que quieras que cambie? (puedes dejarlo vacío)') ?? null;
    if (notes === null) return;
    busy(e.currentTarget, async () => { await adm.be.ai('regenerate', { letterId: l.id, adminNotes: notes }); toast('Nueva versión lista.'); adm.go(`#/editor/${l.id}`, true); }).catch(() => {});
  });
  $('#del', adm.main)?.addEventListener('click', async () => {
    if (!confirmDanger('¿Borrar esta carta para siempre? También se borrarán su respuesta y su estado (leída, favorita). No se puede deshacer.')) return;
    if (l.audio_path) await adm.be.removeFile(l.audio_path).catch(() => {});
    await adm.be.remove('letters', l.id);
    toast('Carta borrada.'); adm.go('#/cartas');
  });
}

// ------------------------------------------------------------------
// ESCRIBIR / GENERAR
// ------------------------------------------------------------------
export async function renderWrite(adm) {
  const memories = await adm.be.list('memories', { eq: { usable_in_letters: true } });
  const tomorrow = addDays(todayMadrid(), 1);
  adm.main.innerHTML = `<h1>Escribir</h1>
    <p class="lede">Escribe tú una carta, o pide un borrador para revisarlo antes de que ella lo vea.</p>
    <div class="grid-3" style="margin-bottom:1rem">
      <a class="panel" href="#/editor/nueva?kind=daily&date=${tomorrow}" style="text-decoration:none;color:inherit"><b>${icon('envelope', 'icon-sm')} Carta de un día</b><p class="muted" style="margin:.4rem 0 0">Ocupa el sitio de la carta diaria de esa fecha.</p></a>
      <a class="panel" href="#/editor/nueva?kind=special&date=${todayMadrid()}" style="text-decoration:none;color:inherit"><b>${icon('key', 'icon-sm')} Carta especial</b><p class="muted" style="margin:.4rem 0 0">Fuera del día a día. Se abre en una fecha, con una palabra o manteniendo el lacre.</p></a>
      <a class="panel" href="#/editor/nueva?kind=future&date=${todayMadrid()}" style="text-decoration:none;color:inherit"><b>${icon('hourglass', 'icon-sm')} Carta del futuro</b><p class="muted" style="margin:.4rem 0 0">Escrita desde un momento imaginario más adelante.</p></a>
    </div>
    <h2>Pedir un borrador</h2>
    ${adm.be.aiAvailable ? '' : '<div class="notice">En modo demostración no hay IA. Cuando configures Supabase y tu clave, este formulario escribirá borradores con tu estilo.</div>'}
    <form class="panel form" id="gen">
      <div class="grid-3">
        ${sel('kind', 'Qué', [['daily', 'Carta de un día'], ['future', 'Carta del futuro'], ['monthly', 'Recuerdo del mes (del mes anterior a la fecha)']], 'daily')}
        ${inp('date', 'Fecha', tomorrow, { type: 'date', required: true })}
        ${sel('category', 'Tipo (si es de un día)', [['', 'Que lo elija el sistema'], ...CAT_OPTIONS], '')}
      </div>
      <div class="grid-3">
        ${sel('length', 'Longitud', [['', 'Que lo elija el sistema'], ['corta', 'Corta'], ['media', 'Media'], ['larga', 'Larga']], '')}
        ${sel('ask_question', 'Pregunta al final', [['', 'A veces'], ['true', 'Sí'], ['false', 'No']], '')}
        ${inp('futureLabel', 'Carta del futuro: desde cuándo', 'dentro de un año')}
      </div>
      <label class="field"><span>Recuerdos a usar (opcional, hasta 3)</span><select class="select" name="memory_ids" multiple size="4" style="min-height:100px">${memories.map((m) => `<option value="${m.id}">${esc(m.title)}</option>`).join('')}</select></label>
      ${chk('is_mystery', 'Que sea un sobre misterioso', false)}
      ${area('adminNotes', 'Indicaciones para este borrador (opcional)', '', { rows: 3, placeholder: 'Por ejemplo: que hable de lo bien que lo hizo en su examen, sin exagerar.' })}
      <div><button class="btn btn-gold" type="submit" data-busy="Escribiendo… (unos segundos)" ${adm.be.aiAvailable ? '' : 'disabled'}>${icon('wand', 'icon-sm')} Escribir borrador</button></div>
    </form>
    <h2>Importar cartas</h2>
    <form class="panel form" id="imp">
      <p class="muted" style="margin:0">Mete de golpe un archivo de cartas ya escritas (el «importar-en-el-panel.json»). Cada una se coloca en su fecha. Si un día ya tiene carta, ese día se salta.</p>
      <label class="field"><span>Archivo .json</span><input class="input" type="file" name="file" accept=".json,application/json" required></label>
      ${chk('approve', 'Aprobarlas ya (se abrirán solas cada día a su hora)', true)}
      ${chk('replace', 'Si ya hay carta ese día, sustituir su texto por el nuevo', false)}
      <div><button class="btn btn-gold" type="submit" data-busy="Importando…">${icon('download', 'icon-sm')} Importar</button></div>
      <p class="muted" id="imp-out" style="margin:0"></p>
    </form>`;

  $('#gen', adm.main).addEventListener('submit', (e) => {
    e.preventDefault();
    const v = readForm(e.currentTarget);
    const overrides = {};
    if (v.category) overrides.category = v.category;
    if (v.length) overrides.length = v.length;
    if (v.ask_question) overrides.ask_question = v.ask_question === 'true';
    if (v.memory_ids?.length) overrides.memory_ids = v.memory_ids.slice(0, 3);
    if (v.is_mystery) overrides.is_mystery = true;
    busy(e.submitter, async () => {
      const r = await adm.be.ai('generate', { kind: v.kind, date: v.date, overrides, adminNotes: v.adminNotes || '', futureLabel: v.futureLabel || '' });
      if (r.skipped) { toast(r.reason, { ms: 6000 }); if (r.letterId) adm.go(`#/editor/${r.letterId}`); return; }
      toast(r.quality?.ok ? 'Borrador listo.' : 'Borrador listo, pero revisa los avisos.');
      adm.go(`#/editor/${r.letterId}`);
    }).catch(() => {});
  });

  $('#imp', adm.main).addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const file = f.file.files[0];
    if (!file) return toast('Elige el archivo primero.', { error: true });
    busy(e.submitter, async () => {
      if (f.replace.checked && !confirmDanger('Las cartas de los días que ya tengan una se van a sustituir por las del archivo. El texto anterior se pierde. ¿Seguir?')) return;
      const r = await importBundle(adm, JSON.parse(await file.text()), f.approve.checked, f.replace.checked);
      $('#imp-out', adm.main).textContent = r;
      toast('Importación terminada.');
    }).catch((err) => { if (err instanceof SyntaxError) toast('Ese archivo no es un .json válido.', { error: true }); });
  });
}

// Importa cartas (y, si vienen, recuerdos, fechas y apodos) desde un archivo .json
export async function importBundle(adm, data, approve, replace = false) {
  const letters = Array.isArray(data) ? data : (data.letters || []);
  const current = (await adm.be.list('letters', { select: 'id, letter_date, kind, status', limit: 5000 }))
    .filter((l) => l.kind === 'daily' && l.status !== 'rejected');
  const byDate = new Map(current.map((l) => [l.letter_date, l]));
  const existing = new Set(byDate.keys());
  let added = 0, replaced = 0; const skipped = [];
  for (const c of letters) {
    const date = c.letter_date || c.fecha;
    const body = String(c.body || c.texto || '').trim();
    const title = String(c.title || c.titulo || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !body || !title) { skipped.push(date || '¿sin fecha?'); continue; }
    const sentences = body.split(/(?<=[.!?…])\s+|\n+/).filter((x) => /\p{L}/u.test(x));
    if (existing.has(date)) {
      const old = byDate.get(date);
      if (!replace || !old) { skipped.push(date); continue; }
      await adm.be.update('letters', old.id, {
        title: title.slice(0, 80), body, teaser: c.teaser || null, question: c.question || c.pregunta || null,
        ...(c.category || c.tipo ? { category: c.category || c.tipo } : {}), is_mystery: !!(c.is_mystery || c.misterio),
        length_words: countWords(body), opening: (sentences[0] || '').slice(0, 300), closing: (sentences[sentences.length - 1] || '').slice(0, 300),
      });
      replaced++; continue;
    }
    await adm.be.insert('letters', {
      kind: 'daily', letter_date: date, title: title.slice(0, 80), body,
      teaser: c.teaser || null, question: c.question || c.pregunta || null,
      category: c.category || c.tipo || null, is_mystery: !!(c.is_mystery || c.misterio), unlock_type: 'none',
      theme: c.theme || null, length_words: countWords(body),
      opening: (sentences[0] || '').slice(0, 300), closing: (sentences[sentences.length - 1] || '').slice(0, 300),
      status: approve ? 'published' : 'pending_review', published_at: approve ? new Date().toISOString() : null,
      publish_at: madridToUtcISO(date, adm.settings.publish_hour ?? 8), generated_by: 'manual',
    });
    existing.add(date); added++;
  }
  let extra = '';
  if (Array.isArray(data.memories) && data.memories.length) {
    const have = new Set((await adm.be.list('memories')).map((m) => m.title));
    let n = 0;
    for (const m of data.memories) if (m.title && m.description && !have.has(m.title)) { await adm.be.insert('memories', { date_precision: 'none', importance: 3, tags: [], usable_in_letters: true, show_to_reader: false, ...m }); n++; }
    if (n) extra += ` ${n === 1 ? 'Un recuerdo añadido' : `${n} recuerdos añadidos`}.`;
  }
  if (Array.isArray(data.special_dates) && data.special_dates.length) {
    const have = new Set((await adm.be.list('special_dates')).map((d) => d.title));
    let n = 0;
    for (const d of data.special_dates) if (d.title && d.the_date && !have.has(d.title)) { await adm.be.insert('special_dates', { recurring: true, kind: 'custom', animation: 'polvo_dorado', show_to_reader: true, ...d }); n++; }
    if (n) extra += ` ${n === 1 ? 'Una fecha importante añadida' : `${n} fechas importantes añadidas`}.`;
  }
  if (data.profile && typeof data.profile === 'object') {
    const p = await adm.be.get('writing_profile', 1);
    const merge = (k) => [...new Set([...(p[k] || []), ...(data.profile[k] || [])])];
    const row = {};
    for (const k of ['nicknames', 'expressions_i_use']) if (data.profile[k]) row[k] = merge(k);
    for (const k of ['how_i_talk', 'affection_style', 'humor_style']) if (data.profile[k] && !p[k]) row[k] = data.profile[k];
    if (Object.keys(row).length) { await adm.be.update('writing_profile', 1, row); extra += ' Tu forma de escribir, actualizada.'; }
  }
  return `${replaced ? `${replaced === 1 ? 'Una carta sustituida' : `${replaced} cartas sustituidas`} (mantienen su estado y su día). ` : ''}${added === 1 ? 'Una carta importada' : `${added} cartas importadas`}${approve ? (added === 1 ? ' y aprobada' : ' y aprobadas') : ' (pendientes de revisión)'}.${skipped.length ? ` Saltadas: ${skipped.join(', ')} (ya había carta o faltaban datos).` : ''}${extra}`;
}
