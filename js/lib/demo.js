// Modo demostración: mismo contrato que Supabase, datos en este navegador.
// Sirve para ver y probar la web antes de configurar nada. Las cartas de
// ejemplo NO hablan de vuestra historia: son muestras de tono, sin anécdotas.
const KEY = 'd365-demo-v4';
// Año del libro: con fecha de fin, por temporadas (julio-junio), como en la base de datos
const bookYear = (d, end) => (!d ? null : !end ? +d.slice(0, 4) : (+d.slice(5, 7) >= 7 ? +d.slice(0, 4) : +d.slice(0, 4) - 1));
const TZ = 'Europe/Madrid';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

const SAMPLES = [
  { d: 0, category: 'reflexiva', title: 'Lo que se queda', teaser: 'Hoy va de una cosa que pensé ayer por la noche', question: '¿Qué cosa pequeña de un día normal te gustaría no olvidar nunca?',
    body: `Ayer por la noche me puse a pensar en por qué recordamos unas cosas y otras no. Hay días enteros que se me han borrado y, en cambio, me acuerdo perfectamente de detalles tontísimos.

Creo que la memoria no guarda lo importante, guarda lo que sentiste. Por eso hay conversaciones de cinco minutos que se quedan para siempre y semanas enteras que desaparecen.

No sé si me explico. Pero me hizo gracia darme cuenta de que la mayoría de las cosas que tengo guardadas de estos meses son pequeñas. Ninguna es un gran momento de película. Son ratos.

Y me parece bien que sea así. Prefiero una vida llena de ratos que me acuerdo que una llena de momentos importantes que se me olvidan.` },
  { d: 1, category: 'divertida', title: 'Informe oficial', teaser: 'Comunicado importante (no tan importante)',
    body: `INFORME DE SEGUIMIENTO, versión de hoy.

Tras una revisión exhaustiva, el abajo firmante concluye lo siguiente:

- Echarte de menos sigue ocurriendo a horas poco razonables.
- Se ha detectado una tendencia preocupante a sonreír al móvil en público.
- Los niveles de ganas de verte superan lo recomendado por cualquier organismo serio.

Recomendación final: seguir exactamente igual.

Firmado, un experto muy poco imparcial.` },
  { d: 2, category: 'apoyo', title: 'No tienes que poder con todo', teaser: 'Para leer despacio, si hoy te hace falta',
    body: `No sé cómo te ha ido hoy. Igual ha sido un día tranquilo y esta carta te pilla tan normal, y entonces guárdala para otro.

Pero si ha sido uno de esos días en los que todo pesa un poco más, solo quería decirte una cosa: no tienes que demostrar nada. Ni a mí ni a nadie.

Puedes estar cansada. Puedes no tener ganas. Puedes dejar cosas para mañana sin sentirte culpable.

Yo voy a seguir aquí igual. Eso no depende de lo productiva que hayas sido.` },
  { d: 4, category: 'pequenos_detalles', title: 'Una tontería', teaser: 'Va de algo minúsculo',
    body: `Una tontería, pero me apetece decírtela.

Me gusta muchísimo cuando te ríes de algo antes de terminar de contarlo. Ese momento en que la historia todavía no ha llegado a la parte graciosa y tú ya no puedes más.

Normalmente acabo riéndome yo también sin saber de qué. Y no me importa nada.` },
  { d: 5, category: 'sorpresa', title: 'Un plan pequeño', teaser: 'Este sobre viene distinto', mystery: true,
    body: `Hoy no te voy a contar nada. Te voy a proponer algo.

Esta noche, antes de dormir, piensa en tres cosas del día que hayan estado bien. Da igual lo pequeñas que sean: un café, una canción, una conversación.

Y mañana me las cuentas. Yo haré lo mismo.

Es un juego muy tonto, ya lo sé. Pero me apetece saber qué cosas te hacen bien un día cualquiera.` },
  { d: 7, category: 'futuro', title: 'Algún día', teaser: 'Hoy toca imaginar', question: '¿Qué experiencia te gustaría que viviéramos juntos este año?',
    body: `Me he dado cuenta de que últimamente me imagino cosas contigo más a menudo. Nada concreto, eh. No te asustes.

Me imagino cosas normales. Hacer la compra sin prisa. Discutir en broma por qué película ver. Aprender algo los dos a la vez y ser malísimos al principio.

Lo que me gusta de imaginarlo es que no necesito que sea nada espectacular. Me vale con que sea contigo.

Así que aquí lo dejo apuntado, para cuando toque.` },
  { d: 9, category: 'agradecimiento', title: 'Gracias por eso', teaser: 'Una cosa que no te digo lo suficiente',
    body: `Gracias por preguntarme cómo estoy y esperar de verdad la respuesta.

Parece poco, pero no lo es. Mucha gente pregunta por preguntar. Tú no. Tú te quedas, escuchas y a veces te acuerdas días después de algo que te conté de pasada.

No sé si eres consciente de lo que se nota eso. Yo sí lo noto. Siempre.` },
];

function seed() {
  const t = today();
  const letters = SAMPLES.map((s, i) => ({
    id: `demo-${i}`, letter_date: addDays(t, -s.d), kind: 'daily', status: 'published',
    title: s.title, body: s.body, teaser: s.teaser, question: s.question || null, category: s.category,
    is_mystery: !!s.mystery, unlock_type: 'none', publish_at: s.d === 0 ? new Date(Date.now() - 60000).toISOString() : addDays(t, -s.d) + 'T06:00:00Z',
    generated_by: 'manual', length_words: s.body.split(/\s+/).length, memory_ids: [], resources: [], metaphors: [], highlighted_phrases: [],
    created_at: new Date(Date.now() - s.d * 864e5).toISOString(), admin_note: 'Carta de ejemplo del modo demostración',
  }));
  letters.push({
    id: 'demo-future', letter_date: addDays(t, -3), kind: 'future', status: 'published', future_from_label: 'Desde dentro de un año',
    title: 'Si estás leyendo esto', teaser: null, question: null, category: 'carta_futuro', is_mystery: false, unlock_type: 'none',
    publish_at: addDays(t, -3) + 'T06:00:00Z', envelope_color: '#7fc4c0', memory_ids: [],
    body: `Si estás leyendo esto, yo ya sé un poco más que tú sobre este año. Pero no te voy a destripar nada.

Solo te digo que me imagino a mí mismo escribiéndote desde ahí y sonriendo. Que ojalá hayamos cumplido alguna de las cosas que decimos «algún día». Y que si alguna no ha salido, que nos haya dado igual.

Desde aquí, todo bien. Sigue así.`,
    created_at: new Date(Date.now() - 3 * 864e5).toISOString(),
  });
  letters.push({
    id: 'demo-sealed', letter_date: addDays(t, -1), kind: 'special', status: 'published', title: 'La que estaba guardada', teaser: null, question: null,
    category: null, is_mystery: false, unlock_type: 'word', unlock_hint: 'Modo demostración: escribe «ejemplo»', unlock_answer: 'ejemplo',
    publish_at: addDays(t, -1) + 'T06:00:00Z', envelope_color: '#f2d39b', memory_ids: [],
    body: `Esta es una carta especial de ejemplo. Las de verdad las escribirás tú desde el panel y se abrirán en una fecha, con una palabra que solo ella sepa, o manteniendo pulsado el lacre.`,
    created_at: new Date().toISOString(),
  });
  return {
    settings: { id: 1, reader_name: 'Daniela', writer_name: '', writer_gender: 'm', project_start_date: '2026-12-01', project_end_date: '2027-01-06', publish_mode: 'review', generation_hour: 7, publish_hour: 8, generation_enabled: false, blocked_categories: [], blocked_until: {}, distance_relevant: false, intimate_level: 2, mystery_frequency: 0.06, question_frequency: 0.25, use_answers: true, monthly_letter_enabled: false, book_unlocked_years: [], extra_instructions: '' },
    writing_profile: { id: 1, how_i_talk: '', expressions_i_use: [], words_i_avoid: ['especial', 'increíble', 'perfecta', 'mundo', 'universo', 'alma', 'destino'], artificial_expressions: ['cada rincón de mi existencia', 'mi corazón encuentra', 'eres mi todo', 'la luz de mi vida', 'mi razón de ser'], romanticism: 3, depth: 3, usual_length: 'media', affection_style: '', humor_style: '', nicknames: [], greeting_examples: [], signoff_examples: [], notes: '', analysis: null },
    writing_samples: [],
    letters,
    letter_states: { 'demo-1': { opened_at: new Date().toISOString(), favorite: true }, 'demo-2': { opened_at: new Date().toISOString() }, 'demo-4': { opened_at: new Date().toISOString() }, 'demo-7': { opened_at: new Date().toISOString() }, 'demo-9': { opened_at: new Date().toISOString() } },
    memories: [
      { id: 'demo-m1', title: 'Ejemplo: un recuerdo que ella puede ver', description: 'Así se verán los recuerdos que marques como visibles. Añade los vuestros desde el panel, con fotos si quieres.', memory_date: addDays(t, -40), date_precision: 'day', category: 'primeros_momentos', importance: 4, tags: [], usable_in_letters: false, show_to_reader: true, times_used: 0, created_at: new Date().toISOString() },
    ],
    memory_photos: [],
    answers: [],
    secrets: [{ id: 'demo-s1', title: 'Encontrado', body: 'Esto es un secreto de ejemplo escondido en la luna. Desde el panel puedes esconder notas en la luna, en una estrella fugaz, en el sobre, al final del archivo o en la firma.', hiding_place: 'luna', reveal_after: t, found_at: null, created_at: new Date().toISOString() }],
    special_dates: [],
    generation_log: [{ id: 1, created_at: new Date().toISOString(), level: 'info', message: 'Modo demostración: aquí aparecerá el registro de cada generación automática.', trigger: 'demo' }],
    push_subscriptions: [],
  };
}

export function createDemoBackend() {
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
  if (!db) db = seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* sin espacio */ } };
  save();
  const isAdminPage = /admin/.test(location.pathname) || window.APP_PANEL === true;
  const st = (id) => db.letter_states[id] || {};
  const visible = (l) => l.status === 'published' && (!l.publish_at || l.publish_at <= new Date().toISOString())
    && l.letter_date <= today() && (l.unlock_type === 'none' || st(l.id).unlocked_at);
  const card = (l) => {
    const s = st(l.id); const hidden = l.is_mystery && !s.opened_at;
    return { id: l.id, date: l.letter_date, kind: l.kind, category: l.category, is_mystery: l.is_mystery, title: hidden ? null : l.title, teaser: l.teaser,
      excerpt: hidden ? null : l.body.replace(/\s+/g, ' ').slice(0, 180), has_question: !!l.question, answered: db.answers.some((a) => a.letter_id === l.id),
      opened: !!s.opened_at, favorite: !!s.favorite, future_from_label: l.future_from_label, envelope_color: l.envelope_color, has_audio: !!l.audio_path, length_words: l.length_words };
  };
  const sorted = () => [...db.letters].sort((a, b) => b.letter_date.localeCompare(a.letter_date));
  const clone = (v) => (v === undefined ? v : typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));
  const delay = (v) => new Promise((r, j) => setTimeout(() => { try { r(clone(v)); } catch (e) { j(e); } }, 60));

  return {
    mode: 'demo',
    vapidPublicKey: '',
    aiAvailable: false,
    async session() { return { user: { email: 'demo@local' }, role: isAdminPage ? 'admin' : 'reader' }; },
    async signIn() {}, async signUpReader() { return 'ok'; }, async claimReader() { return true; }, async resetPassword() {}, async updatePassword() {}, onAuth() {}, async signOut() { try { localStorage.removeItem(KEY); } catch { /* nada */ } location.reload(); },

    context() {
      const t = today();
      const l = db.letters.find((x) => x.kind === 'daily' && x.letter_date === t && visible(x));
      const recent = [
        ...db.memories.filter((m) => m.show_to_reader).slice(0, 3).map((m) => ({ type: 'memory', id: m.id, title: m.title, date: m.memory_date, photo: db.memory_photos.find((p) => p.memory_id === m.id)?.storage_path || null })),
        ...db.letters.filter((x) => ['special', 'future', 'monthly'].includes(x.kind) && visible(x)).slice(0, 2).map((x) => ({ type: 'letter', id: x.id, kind: x.kind, title: x.title, future_from_label: x.future_from_label })),
        ...db.secrets.filter((s) => s.found_at).slice(0, 1).map((s) => ({ type: 'secret', id: s.id, title: s.title })),
      ];
      const sp = db.special_dates.find((d) => d.show_to_reader && (d.recurring ? d.the_date.slice(5) === t.slice(5) : d.the_date === t));
      const S = db.settings, end = S.project_end_date, ty = bookYear(t, end);
      const years = [...new Set(db.letters.filter((x) => x.status === 'published').map((x) => bookYear(x.letter_date, end)))]
        .filter((y) => y < ty || (end && t > end && y === ty) || S.book_unlocked_years.includes(y));
      return delay({
        reader_name: db.settings.reader_name, writer_name: db.settings.writer_name, today: t,
        project_day: Math.max(1, Math.round((Date.parse(t) - Date.parse(S.project_start_date)) / 864e5) + 1),
        start_date: S.project_start_date, end_date: end || null,
        total_days: end ? Math.round((Date.parse(end) - Date.parse(S.project_start_date)) / 864e5) + 1 : null,
        calendar_state: t < S.project_start_date ? 'before' : end && t > end ? 'ended' : 'running', book_season: !!end,
        special_date: sp ? { title: sp.title, kind: sp.kind, animation: sp.animation, greeting: sp.greeting } : null,
        letter: l ? card(l) : null, letter_pending: !l, recent,
        secrets_found: db.secrets.filter((s) => s.found_at).length,
        locked_specials: db.letters.filter((x) => x.status === 'published' && x.unlock_type !== 'none' && !visible(x)).length,
        book_years: years, is_admin: false,
      });
    },
    listLetters() { return delay(sorted().filter(visible).map(card)); },
    searchLetters(q) { const n = norm(q); return delay(sorted().filter((l) => visible(l) && !(l.is_mystery && !st(l.id).opened_at) && (norm(l.title).includes(n) || norm(l.body).includes(n))).map(card)); },
    getLetter(id) {
      const l = db.letters.find((x) => x.id === id);
      if (!l || !visible(l)) return delay(null);
      const a = db.answers.find((x) => x.letter_id === id);
      return delay({ ...card(l), title: l.title, body: l.body, question: l.question, audio_path: l.audio_path || null,
        answer: a ? { text: a.answer, allow_use: a.allow_use } : null,
        photos: db.memory_photos.filter((p) => (l.memory_ids || []).includes(p.memory_id)).map((p) => ({ path: p.storage_path, caption: p.caption })) });
    },
    markOpened(id) { db.letter_states[id] = { ...st(id), opened_at: st(id).opened_at || new Date().toISOString() }; save(); return delay(null); },
    setFavorite(id, f) { db.letter_states[id] = { ...st(id), favorite: f }; save(); return delay(f); },
    randomOld(ex) { const c = db.letters.filter((l) => visible(l) && st(l.id).opened_at && l.id !== ex); return delay(c.length ? c[Math.floor(Math.random() * c.length)].id : null); },
    saveAnswer(id, text, allow) {
      const l = db.letters.find((x) => x.id === id);
      const i = db.answers.findIndex((a) => a.letter_id === id);
      const row = { id: i >= 0 ? db.answers[i].id : uid(), letter_id: id, question: l.question, answer: text.trim(), allow_use: allow, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      if (i >= 0) db.answers[i] = row; else db.answers.push(row);
      save(); return delay({ text: row.answer, allow_use: allow });
    },
    deleteAnswer(id) { db.answers = db.answers.filter((a) => a.letter_id !== id); save(); return delay(null); },
    myAnswers() { return delay(db.answers.map((a) => ({ ...a, date: db.letters.find((l) => l.id === a.letter_id)?.letter_date }))); },
    memories() { return delay(db.memories.filter((m) => m.show_to_reader).map((m) => ({ id: m.id, title: m.title, description: m.description, date: m.memory_date, date_precision: m.date_precision, category: m.category, photos: db.memory_photos.filter((p) => p.memory_id === m.id).map((p) => ({ path: p.storage_path, caption: p.caption })) }))); },
    constellation() { return delay([...db.letters].filter(visible).sort((a, b) => a.letter_date.localeCompare(b.letter_date)).map((l) => ({ id: l.id, date: l.letter_date, category: l.category || l.kind, kind: l.kind, opened: !!st(l.id).opened_at, favorite: !!st(l.id).favorite, title: l.is_mystery && !st(l.id).opened_at ? null : l.title }))); },
    book(year) {
      const end = db.settings.project_end_date;
      return delay({ year, season: !!end, reader_name: db.settings.reader_name, writer_name: db.settings.writer_name,
        letters: db.letters.filter((l) => visible(l) && bookYear(l.letter_date, end) === year).sort((a, b) => a.letter_date.localeCompare(b.letter_date)).map((l) => ({ ...l, date: l.letter_date, favorite: !!st(l.id).favorite })),
        memories: db.memories.filter((m) => m.show_to_reader && bookYear(m.memory_date, end) === year).map((m) => ({ title: m.title, description: m.description, date: m.memory_date })),
        answers: db.answers.map((a) => ({ question: a.question, answer: a.answer, date: db.letters.find((l) => l.id === a.letter_id)?.letter_date })) });
    },
    lockedSpecials() { return delay(db.letters.filter((l) => l.status === 'published' && l.unlock_type !== 'none' && !visible(l)).map((l) => ({ id: l.id, unlock_type: l.unlock_type, hint: l.unlock_hint, envelope_color: l.envelope_color, date: l.letter_date }))); },
    unlockSpecial(id, answer) {
      const l = db.letters.find((x) => x.id === id);
      const ok = l && (l.unlock_type === 'tap' || norm(answer) === norm(l.unlock_answer));
      if (ok) { db.letter_states[id] = { ...st(id), unlocked_at: new Date().toISOString() }; save(); }
      return delay(!!ok);
    },
    findSecret(place) {
      const s = db.secrets.find((x) => x.hiding_place === place && !x.found_at && x.reveal_after <= today());
      if (!s) return delay(null);
      s.found_at = new Date().toISOString(); save();
      return delay({ id: s.id, title: s.title, body: s.body });
    },
    secretPlaces() { return delay([...new Set(db.secrets.filter((s) => !s.found_at && s.reveal_after <= today()).map((s) => s.hiding_place))]); },
    foundSecrets() { return delay(db.secrets.filter((s) => s.found_at).map((s) => ({ id: s.id, title: s.title, body: s.body, found_at: s.found_at }))); },
    async savePush() { throw new Error('Las notificaciones necesitan la web publicada y configurada.'); },
    async deletePush() {},
    async signedUrl(path) { return path?.startsWith('data:') ? path : null; },

    // --- panel ---
    async list(table, { order = 'created_at', ascending = false, eq = null, range = null } = {}) {
      let rows = clone(Array.isArray(db[table]) ? db[table] : []);
      if (eq) rows = rows.filter((r) => Object.entries(eq).every(([k, v]) => r[k] === v));
      if (range) rows = rows.filter((r) => r[range.col] >= range.from && r[range.col] <= range.to);
      rows.sort((a, b) => String(a[order] ?? '').localeCompare(String(b[order] ?? '')) * (ascending ? 1 : -1));
      if (table === 'answers') rows = rows.map((a) => ({ ...a, letters: { letter_date: db.letters.find((l) => l.id === a.letter_id)?.letter_date, title: db.letters.find((l) => l.id === a.letter_id)?.title } }));
      if (table === 'letters') rows = rows.map((l) => ({ ...l, letter_states: st(l.id).opened_at ? [{ opened_at: st(l.id).opened_at, favorite: !!st(l.id).favorite }] : [] }));
      return rows;
    },
    async get(table, id) { return clone(Array.isArray(db[table]) ? db[table].find((r) => r.id === id) : db[table]); },
    async insert(table, row) {
      if (table === 'letters' && row.kind === 'daily' && db.letters.some((l) => l.kind === 'daily' && l.letter_date === row.letter_date && l.status !== 'rejected')) {
        throw new Error('Ya hay una carta diaria para ese día.');
      }
      if (row._plain_word) { row.unlock_answer = row._plain_word; delete row._plain_word; }
      const r = { id: uid(), created_at: new Date().toISOString(), ...row };
      db[table].push(r); save(); return clone(r);
    },
    async update(table, id, row) {
      if (!Array.isArray(db[table])) { Object.assign(db[table], row); save(); return clone(db[table]); }
      const r = db[table].find((x) => x.id === id);
      if (row._plain_word) { row.unlock_answer = row._plain_word; delete row._plain_word; }
      Object.assign(r, row, { updated_at: new Date().toISOString() }); save(); return clone(r);
    },
    async remove(table, id) {
      db[table] = db[table].filter((x) => x.id !== id);
      if (table === 'memories') db.memory_photos = db.memory_photos.filter((p) => p.memory_id !== id);
      if (table === 'letters') { db.answers = db.answers.filter((a) => a.letter_id !== id); delete db.letter_states[id]; }
      save();
    },
    async hashWord(w) { return 'demo:' + norm(w); },
    async upload(_path, blob) {
      return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
    },
    async removeFile() {},
    async ai() { throw new Error('En modo demostración no se generan cartas con IA. Configura Supabase y tu clave de IA (ver README) y funcionará desde aquí.'); },
    exportAll() { return clone(db); },
  };
}
