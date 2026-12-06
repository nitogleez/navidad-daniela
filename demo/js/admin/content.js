// Panel: Recuerdos, Mi forma de escribir, Respuestas y Sorpresas
import { icon } from '../lib/icons.js';
import { $, $$, esc, fmtDate, toast, todayMadrid } from '../lib/dom.js';
import { MEMORY_CATEGORIES } from '../shared/categories.js';
import { inp, area, sel, chk, range, listInp, readForm, busy, resizeImage, confirmDanger, fmtDateTime, PLACE_LABEL } from './core.js';

const memCat = (id) => (MEMORY_CATEGORIES.find(([k]) => k === id) || [, id])[1];

// ------------------------------------------------------------------
// RECUERDOS
// ------------------------------------------------------------------
export async function renderMemories(adm, editId) {
  const [mems, photos] = await Promise.all([adm.be.list('memories', { order: 'memory_date' }), adm.be.list('memory_photos', { order: 'created_at', ascending: true })]);
  const m = editId && editId !== 'nuevo' ? mems.find((x) => x.id === editId) : null;
  const editing = editId != null;
  const mPhotos = m ? photos.filter((p) => p.memory_id === m.id) : [];

  adm.main.innerHTML = `<div class="row"><h1>Recuerdos</h1><span class="spacer"></span>${editing ? `<a class="btn" href="#/recuerdos">${icon('back', 'icon-sm')} Todos</a>` : `<a class="btn btn-gold" href="#/recuerdos/nuevo">${icon('plus', 'icon-sm')} Añadir recuerdo</a>`}</div>
    <p class="lede">Lo que el sistema puede usar al escribir. Solo usa recuerdos marcados como «se puede usar» y nunca se inventa detalles que no estén aquí: cuanto más concreta la descripción, mejores cartas.</p>
    ${editing ? `<form class="panel form" id="mf">
      ${inp('title', 'Título', m?.title, { required: true, maxlength: 140, placeholder: 'La primera vez que…' })}
      ${area('description', 'Qué pasó (con los detalles que quieras que se usen)', m?.description, { required: true, rows: 5, maxlength: 4000 })}
      <div class="grid-3">
        ${inp('memory_date', 'Fecha (si la hay)', m?.memory_date, { type: 'date' })}
        ${sel('date_precision', 'Precisión de la fecha', [['day', 'Día exacto'], ['month', 'Solo el mes'], ['year', 'Solo el año'], ['none', 'Sin fecha']], m?.date_precision || 'day')}
        ${sel('category', 'Categoría', MEMORY_CATEGORIES, m?.category || 'pequenos_detalles')}
      </div>
      <div class="grid-2">
        ${range('importance', 'Importancia', m?.importance ?? 3, 1, 5, 1, '5 = de los que más importan')}
        ${inp('tags', 'Etiquetas', (m?.tags || []).join(', '), { help: 'Separadas por comas: café, lluvia, viaje…' })}
      </div>
      <div class="checks">
        ${chk('usable_in_letters', 'Se puede usar en cartas', m ? m.usable_in_letters : true)}
        ${chk('show_to_reader', 'Ella puede verlo en «Recuerdos»', m ? m.show_to_reader : false)}
      </div>
      ${m ? `<div class="field"><span>Fotos</span>
        <div class="thumbs">${mPhotos.map((p) => `<figure data-p="${p.id}"><img data-path="${esc(p.storage_path)}" alt=""><figcaption><input class="input" value="${esc(p.caption || '')}" placeholder="Pie de foto" data-cap="${p.id}"><button class="btn btn-sm btn-quiet" type="button" data-delp="${p.id}" aria-label="Borrar foto">${icon('trash', 'icon-sm')}</button></figcaption></figure>`).join('')}</div>
        <label class="drop" style="margin-top:.6rem;display:block;cursor:pointer">${icon('frame', 'icon-sm')} Añadir fotos (se reducen a 1600 px antes de subirlas)<input type="file" accept="image/*" multiple id="ph" class="visually-hidden"></label></div>`
      : '<p class="muted">Guarda el recuerdo para poder añadirle fotos.</p>'}
      <div class="row"><button class="btn btn-gold" type="submit">Guardar</button>${m ? `<span class="spacer"></span><button class="btn btn-quiet btn-danger" type="button" id="delm">${icon('trash', 'icon-sm')} Borrar recuerdo</button>` : ''}</div>
    </form>` : (mems.length ? `<ul class="list">${mems.map((x) => `<li><div class="head"><a class="title" href="#/recuerdos/${x.id}" style="color:inherit;text-decoration:none">${esc(x.title)}</a>
        <span class="muted">${x.memory_date ? fmtDate(x.memory_date) : 'sin fecha'} · ${esc(memCat(x.category))} · importancia ${x.importance}</span></div>
        <p>${esc(x.description.slice(0, 220))}${x.description.length > 220 ? '…' : ''}</p>
        <div class="tags">${x.usable_in_letters ? '<span class="tag">se puede usar</span>' : '<span class="tag">no usar en cartas</span>'}${x.show_to_reader ? '<span class="tag">visible para ella</span>' : ''}${x.times_used ? `<span class="tag">usado ${x.times_used} ${x.times_used === 1 ? 'vez' : 'veces'}</span>` : ''}${photos.some((p) => p.memory_id === x.id) ? `<span class="tag">${photos.filter((p) => p.memory_id === x.id).length} fotos</span>` : ''}${(x.tags || []).map((t) => `<span class="tag">#${esc(t)}</span>`).join('')}</div></li>`).join('')}</ul>`
      : '<div class="panel"><p style="margin:0">Todavía no hay recuerdos. Sin ellos, las cartas hablarán en general y no podrá haber cartas nostálgicas.</p></div>')}`;

  if (!editing) return;
  const form = $('#mf', adm.main);
  form.querySelectorAll('img[data-path]').forEach(async (img) => { const u = await adm.be.signedUrl(img.dataset.path); if (u) img.src = u; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = readForm(form);
    if (!v.title || !v.description) return toast('Faltan el título o la descripción.', { error: true });
    const row = { title: v.title, description: v.description, memory_date: v.memory_date, date_precision: v.memory_date ? v.date_precision : 'none', category: v.category, importance: v.importance, tags: (v.tags || '').split(',').map((t) => t.trim()).filter(Boolean), usable_in_letters: v.usable_in_letters, show_to_reader: v.show_to_reader };
    busy(e.submitter, async () => {
      const saved = m ? await adm.be.update('memories', m.id, row) : await adm.be.insert('memories', row);
      toast(m ? 'Recuerdo guardado.' : 'Recuerdo guardado. Ya puedes añadir fotos.');
      adm.go(`#/recuerdos/${saved?.id || m.id}`, true);
    }).catch(() => {});
  });
  $('#ph', adm.main)?.addEventListener('change', (e) => busy(null, async () => {
    for (const file of e.target.files) {
      const { blob, width, height } = await resizeImage(file);
      const path = await adm.be.upload(`photos/${m.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.webp`, blob, 'image/webp');
      await adm.be.insert('memory_photos', { memory_id: m.id, storage_path: path, width, height });
    }
    toast('Fotos subidas.');
    adm.go(`#/recuerdos/${m.id}`, true);
  }).catch(() => {}));
  $$('[data-cap]', adm.main).forEach((i) => i.addEventListener('change', () => adm.be.update('memory_photos', i.dataset.cap, { caption: i.value.trim() || null }).then(() => toast('Pie de foto guardado.'))));
  $$('[data-delp]', adm.main).forEach((b) => b.addEventListener('click', async () => {
    if (!confirmDanger('¿Borrar esta foto?')) return;
    const p = mPhotos.find((x) => x.id === b.dataset.delp);
    await adm.be.removeFile(p.storage_path).catch(() => {});
    await adm.be.remove('memory_photos', p.id);
    b.closest('figure').remove(); toast('Foto borrada.');
  }));
  $('#delm', adm.main)?.addEventListener('click', async () => {
    if (!confirmDanger('¿Borrar este recuerdo y sus fotos? No se puede deshacer.')) return;
    for (const p of mPhotos) await adm.be.removeFile(p.storage_path).catch(() => {});
    await adm.be.remove('memories', m.id);
    toast('Recuerdo borrado.'); adm.go('#/recuerdos');
  });
}

// ------------------------------------------------------------------
// MI FORMA DE ESCRIBIR
// ------------------------------------------------------------------
export async function renderStyle(adm) {
  const [p, samples] = await Promise.all([adm.be.get('writing_profile', 1), adm.be.list('writing_samples')]);
  const a = p.analysis;
  adm.main.innerHTML = `<h1>Mi forma de escribir</h1>
    <p class="lede">Esto es lo que más pesa al escribir cada carta. Cuanto más tuyo sea, menos se notará que hay una herramienta detrás.</p>
    <form class="panel form" id="pf">
      ${area('how_i_talk', 'Cómo sueles hablar', p.how_i_talk, { rows: 3, placeholder: 'Frases cortas, digo mucho «bueno», no soy de grandes declaraciones, me gusta hacer bromas tontas…' })}
      <div class="grid-2">
        ${area('affection_style', 'Cómo expresas el cariño', p.affection_style, { rows: 3, placeholder: 'Más con detalles y gestos que con palabras grandes…' })}
        ${area('humor_style', 'Tu tipo de humor', p.humor_style, { rows: 3, placeholder: 'Ironía suave, exagerar en broma, reírme de mí mismo…' })}
      </div>
      <div class="grid-2">
        ${listInp('expressions_i_use', 'Expresiones que usas', p.expressions_i_use)}
        ${listInp('words_i_avoid', 'Palabras que no sueles usar', p.words_i_avoid, 'Una por línea. El sistema las vigila en cada carta.')}
      </div>
      <div class="grid-2">
        ${listInp('artificial_expressions', 'Expresiones demasiado artificiales para ti', p.artificial_expressions, 'Si aparecen, la carta se reescribe.')}
        ${listInp('nicknames', 'Cómo la llamas', p.nicknames)}
      </div>
      <div class="grid-2">
        ${listInp('greeting_examples', 'Cómo sueles empezar', p.greeting_examples, 'Ej.: «Oye», «Hola, tú». Una por línea.')}
        ${listInp('signoff_examples', 'Cómo sueles despedirte', p.signoff_examples)}
      </div>
      <div class="grid-3">
        ${range('romanticism', 'Romanticismo', p.romanticism, 1, 5, 1, '1 = muy poco · 5 = mucho')}
        ${range('depth', 'Profundidad', p.depth, 1, 5, 1, '1 = ligero · 5 = muy profundo')}
        ${sel('usual_length', 'Cuánto sueles escribir', [['corta', 'Poco'], ['media', 'Lo normal'], ['larga', 'Bastante'], ['variable', 'Depende del día']], p.usual_length)}
      </div>
      ${area('notes', 'Algo más que deba saber', p.notes, { rows: 2 })}
      <div><button class="btn btn-gold" type="submit">Guardar mi forma de escribir</button></div>
    </form>

    <h2>Textos reales tuyos</h2>
    <p class="muted">Pega mensajes o cartas que le hayas escrito. Se usan para aprender tu ritmo, vocabulario y forma de empezar y acabar; el sistema comprueba que nunca copie frases de aquí.</p>
    <form class="panel form" id="sf">
      ${area('text', 'Nuevo texto', '', { rows: 5, minlength: 20, maxlength: 8000, required: true })}
      ${inp('context_note', 'Contexto (opcional)', '', { placeholder: 'WhatsApp de un martes, carta de cumpleaños…' })}
      <div class="row"><button class="btn" type="submit">${icon('plus', 'icon-sm')} Añadir texto</button><span class="spacer"></span>
        <button class="btn btn-gold" type="button" id="an" data-busy="Analizando…" ${samples.length < 2 || !adm.be.aiAvailable ? 'disabled' : ''}>${icon('sparkle', 'icon-sm')} Analizar mi estilo</button></div>
      ${samples.length < 2 ? '<small class="muted">Con dos textos o más se puede analizar tu estilo (cuantos más, mejor).</small>' : ''}
    </form>
    ${samples.length ? `<ul class="list" style="margin-top:1rem">${samples.map((s) => `<li><div class="head"><span class="muted">${esc(s.context_note || 'Texto')} · ${fmtDateTime(s.created_at)}</span><span class="spacer"></span><button class="btn btn-sm btn-quiet btn-danger" type="button" data-dels="${s.id}">Borrar</button></div><p>${esc(s.text.slice(0, 400))}${s.text.length > 400 ? '…' : ''}</p></li>`).join('')}</ul>` : ''}

    ${a ? `<h2>Lo que se ha aprendido de tus textos</h2><div class="panel">
      ${a.ai_summary ? `<p style="margin-top:0">${esc(a.ai_summary)}</p>` : ''}
      <div class="meta-grid">
        <div><span>Palabras por frase</span>${a.sentence_avg_words} de media</div>
        <div><span>Frases muy cortas</span>${Math.round(a.sentence_short_ratio * 100)} %</div>
        <div><span>Preguntas</span>${Math.round(a.question_ratio * 100)} % de las frases</div>
        <div><span>Exclamaciones</span>${Math.round(a.exclamation_ratio * 100)} %</div>
        <div><span>Registro</span>${esc(a.formality)}</div>
        <div><span>Textos analizados</span>${a.samples}</div>
      </div>
      ${a.fillers?.length ? `<h3>Muletillas y giros tuyos</h3><div class="tags">${a.fillers.map((f) => `<span class="tag">${esc(f)}</span>`).join('')}</div>` : ''}
      ${a.ai_do?.length ? `<h3>Rasgos a imitar</h3><ul>${a.ai_do.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${a.ai_dont?.length ? `<h3>Lo que nunca harías</h3><ul>${a.ai_dont.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="muted">Actualizado: ${fmtDateTime(p.analysis_updated_at)}</p></div>` : ''}`;

  $('#pf', adm.main).addEventListener('submit', (e) => {
    e.preventDefault();
    const v = readForm(e.currentTarget);
    busy(e.submitter, async () => { await adm.be.update('writing_profile', 1, v); toast('Guardado. Se aplica desde la próxima carta.'); }).catch(() => {});
  });
  $('#sf', adm.main).addEventListener('submit', (e) => {
    e.preventDefault();
    const v = readForm(e.currentTarget);
    if (!v.text || v.text.length < 20) return toast('El texto es demasiado corto (mínimo 20 caracteres).', { error: true });
    busy(e.submitter, async () => { await adm.be.insert('writing_samples', { text: v.text, context_note: v.context_note }); toast('Texto añadido.'); adm.refresh(); }).catch(() => {});
  });
  $('#an', adm.main).addEventListener('click', (e) => busy(e.currentTarget, async () => { await adm.be.ai('analyze_style'); toast('Estilo analizado.'); adm.refresh(); }).catch(() => {}));
  $$('[data-dels]', adm.main).forEach((b) => b.addEventListener('click', async () => {
    if (!confirmDanger('¿Borrar este texto de ejemplo?')) return;
    await adm.be.remove('writing_samples', b.dataset.dels); adm.refresh();
  }));
}

// ------------------------------------------------------------------
// RESPUESTAS
// ------------------------------------------------------------------
export async function renderAnswers(adm) {
  const rows = await adm.be.list('answers', { select: '*, letters(letter_date, title)', order: 'updated_at' });
  let seen = '';
  try { seen = localStorage.getItem('d365-answers-seen') || ''; localStorage.setItem('d365-answers-seen', new Date().toISOString()); } catch { /* sin almacenamiento */ }
  adm.main.innerHTML = `<h1>Sus respuestas</h1>
    <p class="lede">Lo que ha contestado a las preguntas de las cartas. Solo las que marcó con «puedes tenerla en cuenta» se usan para cartas futuras.</p>
    ${rows.length ? `<ul class="list">${rows.map((a) => `<li data-a="${a.id}"><div class="head">
        <span class="title">${esc(a.question)}</span>${(a.updated_at || a.created_at) > seen ? '<span class="pill pending_review">Nueva</span>' : ''}</div>
        <p style="font-family:var(--font-serif);font-size:1.08rem;color:var(--ink-100);margin-top:.5rem">${esc(a.answer)}</p>
        <div class="row" style="margin-top:.6rem"><span class="muted">${a.letters ? `Carta del ${fmtDate(a.letters.letter_date)}` : ''} · ${fmtDateTime(a.updated_at || a.created_at)} · ${a.allow_use ? 'puede usarse' : 'solo para leer'}${a.used_in_letters ? ` · usada ${a.used_in_letters} ${a.used_in_letters === 1 ? 'vez' : 'veces'}` : ''}</span>
        <span class="spacer"></span><a class="btn btn-sm" href="#/editor/${a.letter_id}">Ver carta</a><button class="btn btn-sm btn-quiet btn-danger" type="button" data-del>Borrar</button></div></li>`).join('')}</ul>`
    : '<div class="panel"><p style="margin:0">Aún no ha respondido ninguna pregunta.</p></div>'}`;
  $$('[data-a]', adm.main).forEach((li) => $('[data-del]', li).addEventListener('click', async () => {
    if (!confirmDanger('¿Borrar esta respuesta? Ella tampoco la verá ya.')) return;
    await adm.be.remove('answers', li.dataset.a); li.remove(); toast('Respuesta borrada.');
  }));
}

// ------------------------------------------------------------------
// SORPRESAS: secretos escondidos y fechas importantes
// ------------------------------------------------------------------
export async function renderSurprises(adm) {
  const [secrets, dates] = await Promise.all([adm.be.list('secrets'), adm.be.list('special_dates', { order: 'the_date', ascending: true })]);
  const places = Object.entries(PLACE_LABEL);
  adm.main.innerHTML = `<h1>Sorpresas</h1>
    <p class="lede">Notas escondidas por la web y días que merecen algo distinto. Las cartas especiales, del futuro y los sobres misteriosos se crean desde <a href="#/escribir">Escribir</a>.</p>

    <h2>Caja de secretos</h2>
    <p class="muted">Cada nota se esconde en un sitio. Cuando haya una disponible, ese sitio da una pista (el corazoncito se mueve, el corazón volador pasa más a menudo). Al encontrarla se guarda en su caja.${adm.settings.writer_name ? '' : ' Para esconder en «la firma», pon tu nombre en Ajustes.'}</p>
    <form class="panel form" id="secf">
      <div class="grid-2">${inp('title', 'Título (opcional)', '')}${sel('hiding_place', 'Dónde se esconde', places, 'luna')}</div>
      ${area('body', 'Mensaje', '', { rows: 3, required: true, maxlength: 3000 })}
      <div class="grid-2">${inp('reveal_after', 'Disponible a partir de', todayMadrid(), { type: 'date' })}<div class="field" style="align-self:end"><button class="btn btn-gold" type="submit">${icon('box', 'icon-sm')} Esconder</button></div></div>
    </form>
    ${secrets.length ? `<ul class="list" style="margin-top:1rem">${secrets.map((s) => `<li><div class="head"><span class="title">${esc(s.title || 'Sin título')}</span><span class="muted">${esc(PLACE_LABEL[s.hiding_place])} · desde ${fmtDate(s.reveal_after)}</span>
      ${s.found_at ? `<span class="pill published">Encontrado ${fmtDateTime(s.found_at)}</span>` : '<span class="pill">Escondido</span>'}<span class="spacer"></span><button class="btn btn-sm btn-quiet btn-danger" type="button" data-dsec="${s.id}">Borrar</button></div><p>${esc(s.body)}</p></li>`).join('')}</ul>` : ''}

    <h2>Fechas importantes</h2>
    <p class="muted">Ese día la portada cambia (saludo propio y una animación suave) y la carta lo tiene en cuenta.</p>
    <form class="panel form" id="datef">
      <div class="grid-3">${inp('title', 'Qué se celebra', '', { required: true, placeholder: 'Nuestro aniversario' })}${inp('the_date', 'Fecha', '', { type: 'date', required: true })}${sel('kind', 'Tipo', [['aniversario', 'Aniversario'], ['cumpleanos', 'Cumpleaños'], ['custom', 'Otra']], 'aniversario')}</div>
      <div class="grid-2">${sel('animation', 'Animación del cielo', [['polvo_dorado', 'Polvo dorado'], ['lluvia_estrellas', 'Lluvia de estrellas'], ['aurora', 'Aurora']], 'polvo_dorado')}${inp('greeting', 'Saludo de ese día (opcional)', '', { placeholder: 'Si lo dejas vacío, se muestra el título bajo el saludo normal' })}</div>
      ${area('note_for_ai', 'Qué tener en cuenta al escribir ese día (opcional)', '', { rows: 2 })}
      <div class="checks">${chk('recurring', 'Se repite cada año', true)}${chk('show_to_reader', 'Ella ve la celebración en la portada', true)}</div>
      <div><button class="btn btn-gold" type="submit">${icon('calendar', 'icon-sm')} Añadir fecha</button></div>
    </form>
    ${dates.length ? `<ul class="list" style="margin-top:1rem">${dates.map((d) => `<li><div class="head"><span class="title">${esc(d.title)}</span><span class="muted">${fmtDate(d.the_date, d.recurring ? { day: 'numeric', month: 'long' } : undefined)}${d.recurring ? ' · cada año' : ''} · ${esc(d.animation.replace('_', ' '))}</span><span class="spacer"></span><button class="btn btn-sm btn-quiet btn-danger" type="button" data-ddate="${d.id}">Borrar</button></div>${d.note_for_ai ? `<p>${esc(d.note_for_ai)}</p>` : ''}</li>`).join('')}</ul>` : ''}`;

  $('#secf', adm.main).addEventListener('submit', (e) => {
    e.preventDefault();
    const v = readForm(e.currentTarget);
    if (!v.body) return toast('Escribe el mensaje.', { error: true });
    busy(e.submitter, async () => { await adm.be.insert('secrets', { title: v.title, body: v.body, hiding_place: v.hiding_place, reveal_after: v.reveal_after || todayMadrid() }); toast('Escondido.'); adm.refresh(); }).catch(() => {});
  });
  $('#datef', adm.main).addEventListener('submit', (e) => {
    e.preventDefault();
    const v = readForm(e.currentTarget);
    if (!v.title || !v.the_date) return toast('Faltan el nombre o la fecha.', { error: true });
    busy(e.submitter, async () => { await adm.be.insert('special_dates', v); toast('Fecha añadida.'); adm.refresh(); }).catch(() => {});
  });
  $$('[data-dsec]', adm.main).forEach((b) => b.addEventListener('click', async () => { if (confirmDanger('¿Borrar este secreto?')) { await adm.be.remove('secrets', b.dataset.dsec); adm.refresh(); } }));
  $$('[data-ddate]', adm.main).forEach((b) => b.addEventListener('click', async () => { if (confirmDanger('¿Borrar esta fecha?')) { await adm.be.remove('special_dates', b.dataset.ddate); adm.refresh(); } }));
}
