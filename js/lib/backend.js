// Capa de datos única para la web de Daniela y el panel.
// · Con Supabase configurado (config.js) habla con la base de datos real.
// · Sin configurar, arranca en «modo demostración» con datos de ejemplo
//   guardados solo en este navegador, para ver la web antes de montarla.
import { createDemoBackend } from './demo.js';

const cfg = window.APP_CONFIG || {};
export const IS_DEMO = !cfg.supabaseUrl || !cfg.supabaseAnonKey;

let backendPromise;
export function getBackend() {
  if (!backendPromise) backendPromise = IS_DEMO ? Promise.resolve(createDemoBackend()) : createSupabaseBackend();
  return backendPromise;
}

// ------------------------------------------------------------------
// Caché local para poder leer sin conexión lo último que se cargó
// ------------------------------------------------------------------
const CACHE_KEY = 'd365-cache-v1';
function cacheGet(k) { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}')[k]; } catch { return undefined; } }
function cacheSet(k, v) {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    all[k] = v;
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch { /* almacenamiento lleno o bloqueado: seguimos sin caché */ }
}
export function clearCache() { try { localStorage.removeItem(CACHE_KEY); } catch { /* nada */ } }

export const offlineState = { offline: false, listeners: new Set() };
function setOffline(v) {
  if (offlineState.offline === v) return;
  offlineState.offline = v;
  offlineState.listeners.forEach((fn) => fn(v));
}

async function createSupabaseBackend() {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
  const sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'd365-auth' },
  });

  async function rpc(name, args = {}, { cache = false } = {}) {
    const key = cache ? `${name}:${JSON.stringify(args)}` : null;
    try {
      const { data, error } = await sb.rpc(name, args);
      if (error) throw Object.assign(new Error(error.message), { code: error.code });
      setOffline(false);
      if (key) cacheSet(key, data);
      return data;
    } catch (e) {
      const network = e instanceof TypeError || /fetch|network|Failed/i.test(e.message);
      if (network && key) {
        const cached = cacheGet(key);
        if (cached !== undefined) { setOffline(true); return cached; }
      }
      throw e;
    }
  }

  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

  return {
    mode: 'supabase',
    vapidPublicKey: cfg.vapidPublicKey || '',
    // --- sesión ---
    async session() {
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return null;
      const { data: profile } = await sb.from('profiles').select('role, display_name').eq('id', user.id).maybeSingle();
      return { user, role: profile?.role || null };
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : error.message);
    },
    async signUpReader(email, password, code) {
      try { sessionStorage.setItem('d365-invite', code); } catch { /* sin almacenamiento */ }
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) throw new Error(/registered/i.test(error.message) ? 'Ese correo ya tiene cuenta: usa «Entrar».' : error.message);
      if (!data.session) return 'confirm';
      if (!(await this.claimReader(code))) throw new Error('La palabra secreta no es esa.');
      return 'ok';
    },
    claimReader: (code) => rpc('claim_reader', { p_code: code }),
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error) throw new Error(error.message);
    },
    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw new Error(error.message);
    },
    onAuth(cb) { sb.auth.onAuthStateChange((event) => cb(event)); },
    async signOut() { clearCache(); await sb.auth.signOut(); },

    // --- lectora ---
    context: () => rpc('app_context', {}, { cache: true }),
    listLetters: () => rpc('list_letters', {}, { cache: true }),
    searchLetters: (q) => rpc('search_letters', { p_query: q }),
    getLetter: (id) => rpc('get_letter', { p_id: id }, { cache: true }),
    markOpened: (id) => rpc('mark_opened', { p_id: id }),
    setFavorite: (id, fav) => rpc('set_favorite', { p_id: id, p_favorite: fav }),
    randomOld: (exclude) => rpc('random_old_letter', { p_exclude: exclude || null }),
    saveAnswer: (id, text, allow) => rpc('save_answer', { p_letter_id: id, p_answer: text, p_allow_use: allow }),
    deleteAnswer: (id) => rpc('delete_my_answer', { p_letter_id: id }),
    myAnswers: () => rpc('list_my_answers'),
    memories: () => rpc('list_reader_memories', {}, { cache: true }),
    constellation: () => rpc('constellation', {}, { cache: true }),
    book: (year) => rpc('book', { p_year: year }, { cache: true }),
    lockedSpecials: () => rpc('list_locked_specials'),
    unlockSpecial: (id, answer) => rpc('unlock_special', { p_id: id, p_answer: answer ?? null }),
    findSecret: (place) => rpc('find_secret', { p_place: place }),
    secretPlaces: () => rpc('secret_places_available').catch(() => []),
    foundSecrets: () => rpc('list_found_secrets', {}, { cache: true }),
    savePush: (s) => rpc('save_push_subscription', { p_endpoint: s.endpoint, p_p256dh: s.keys.p256dh, p_auth: s.keys.auth }),
    deletePush: (endpoint) => rpc('delete_push_subscription', { p_endpoint: endpoint }),
    async signedUrl(path, seconds = 3600) {
      if (!path) return null;
      const { data, error } = await sb.storage.from('private').createSignedUrl(path, seconds);
      return error ? null : data.signedUrl;
    },

    // --- administración (protegido por RLS: solo funciona con rol admin) ---
    async list(table, { select = '*', order = 'created_at', ascending = false, eq = null, limit = 500, range = null } = {}) {
      let q = sb.from(table).select(select).order(order, { ascending }).limit(limit);
      if (eq) for (const [k, v] of Object.entries(eq)) q = q.eq(k, v);
      if (range) q = q.gte(range.col, range.from).lte(range.col, range.to);
      return must(await q);
    },
    async get(table, id, key = 'id') { return must(await sb.from(table).select('*').eq(key, id).maybeSingle()); },
    async insert(table, row) { return must(await sb.from(table).insert(row).select().single()); },
    async update(table, id, row, key = 'id') { return must(await sb.from(table).update(row).eq(key, id).select().maybeSingle()); },
    async remove(table, id, key = 'id') { must(await sb.from(table).delete().eq(key, id)); },
    async hashWord(word) { return rpc('hash_unlock_word', { p_word: word }); },
    async upload(path, blob, contentType) {
      must(await sb.storage.from('private').upload(path, blob, { contentType, upsert: false, cacheControl: '3600' }));
      return path;
    },
    async removeFile(path) { if (path) must(await sb.storage.from('private').remove([path])); },
    async ai(action, body = {}) {
      const { data, error } = await sb.functions.invoke('letters-ai', { body: { action, ...body } });
      if (error) {
        let msg = error.message;
        try { msg = (await error.context.json()).error || msg; } catch { /* sin cuerpo */ }
        throw new Error(msg);
      }
      return data;
    },
    aiAvailable: true,
  };
}
