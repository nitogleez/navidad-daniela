// Vista de ejemplo: las cartas van cifradas en cartas.bin y solo se abren con la contraseña.
// Lo que se haga aquí se guarda solo en este navegador.
const KEY = 'd365-demo-v4';
const FLAG = 'vista-ejemplo-cartas-v1';
window.DEMO_ALL_OPEN = true;

const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2));
const words = (t) => (String(t).match(/[\p{L}\p{N}]+/gu) || []).length;

async function decrypt(pass) {
  const f = await (await fetch('./cartas.bin', { cache: 'no-store' })).json();
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm(pass)), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(f.salt), iterations: f.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(f.iv) }, key, b64(f.ct));
  return JSON.parse(new TextDecoder().decode(plain));
}

async function seed(data) {
  const { createDemoBackend } = await import('./js/lib/demo.js');
  try { localStorage.removeItem(KEY); } catch { /* nada */ }
  createDemoBackend();
  const db = JSON.parse(localStorage.getItem(KEY));
  const now = new Date().toISOString();
  const past = new Date(Date.now() - 60000).toISOString();
  db.letters = data.letters.map((c) => ({
    id: uid(), kind: 'daily', status: 'published', letter_date: c.letter_date, title: c.title, body: c.body,
    teaser: c.teaser, question: c.question || null, category: c.category, is_mystery: !!c.is_mystery, unlock_type: 'none',
    publish_at: past, published_at: now, generated_by: 'manual', length_words: words(c.body),
    memory_ids: [], resources: [], metaphors: [], highlighted_phrases: [], created_at: now,
  }));
  db.letter_states = {}; db.answers = []; db.memories = []; db.memory_photos = []; db.secrets = [];
  db.special_dates = [];
  localStorage.setItem(KEY, JSON.stringify(db));
  localStorage.setItem(FLAG, '1');
}

function ready() {
  try { return localStorage.getItem(FLAG) === '1' && !!localStorage.getItem(KEY); } catch { return false; }
}

function gate() {
  return new Promise((resolve) => {
    const app = document.getElementById('app') || document.body;
    app.innerHTML = `<section class="view login"><h1>Una sorpresa</h1>
      <p>Escribe la contraseña que te han dado para verlo.</p>
      <form id="gate" novalidate>
        <label class="field"><span>Contraseña</span><input class="input" type="password" name="pass" autocomplete="off" required></label>
        <p class="form-error" role="alert"></p>
        <button class="btn btn-gold" type="submit">Entrar</button>
      </form></section>`;
    const f = app.querySelector('#gate');
    f.pass.focus();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = f.querySelector('.form-error'); err.textContent = '';
      const btn = f.querySelector('button'); btn.textContent = 'Abriendo…'; btn.disabled = true;
      try {
        const data = await decrypt(f.pass.value);
        await seed(data);
        resolve();
      } catch {
        err.textContent = 'Esa no es la contraseña.';
        btn.textContent = 'Entrar'; btn.disabled = false; f.pass.select();
      }
    });
  });
}

if (!ready()) await gate();
await import('./js/app.js');
