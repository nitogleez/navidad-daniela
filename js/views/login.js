// Entrada privada (y cambio de contraseña al volver del correo de recuperación).
import { $, toast } from '../lib/dom.js';
import { heartWalker } from '../lib/art.js';

export function renderLogin(app, session, { recovery = false } = {}) {
  document.body.classList.remove('is-reading');
  if (session && !session.role && !recovery) {
    let saved = '';
    try { saved = sessionStorage.getItem('d365-invite') || ''; } catch { /* nada */ }
    app.root.innerHTML = `<section class="view login"><h1>Casi</h1><p>Tu cuenta ya está creada. Escribe la palabra secreta para abrir tus cartas.</p>
      <form id="claim" novalidate><label class="field"><span>Palabra secreta</span><input class="input" type="text" name="code" autocomplete="off" autocapitalize="off" required></label>
      <p class="form-error" role="alert"></p><button class="btn btn-gold" type="submit">Abrir</button></form>
      <button class="btn btn-quiet" type="button" id="out">Cerrar sesión</button></section>`;
    const f = $('#claim');
    f.code.value = saved;
    $('#out').addEventListener('click', () => app.be.signOut().then(() => location.reload()));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const er = $('.form-error', f); er.textContent = '';
      try {
        if (await app.be.claimReader(f.code.value.trim())) { try { sessionStorage.removeItem('d365-invite'); } catch { /* nada */ } location.hash = '#/'; location.reload(); }
        else er.textContent = 'Esa no es la palabra, o esta invitación ya se ha usado.';
      } catch (e2) { er.textContent = e2.message; }
    });
    return;
  }
  if (recovery) {
    app.root.innerHTML = `<section class="view login" aria-labelledby="l-t"><h1 id="l-t">Nueva <em>contraseña</em></h1>
      <form id="pw"><label class="field"><span>Contraseña nueva (mínimo 8 caracteres)</span><input class="input" type="password" name="p" minlength="8" autocomplete="new-password" required></label>
      <p class="form-error" role="alert"></p><button class="btn btn-gold" type="submit">Guardar</button></form></section>`;
    $('#pw').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await app.be.updatePassword(e.currentTarget.p.value); app.recovering = false; toast('Contraseña cambiada.'); location.hash = '#/'; location.reload(); }
      catch (err) { $('.form-error').textContent = err.message; }
    });
    return;
  }
  app.root.innerHTML = `<section class="view login" aria-labelledby="l-t">
    ${heartWalker()}
    <h1 id="l-t">365 días<br><em>para ti</em></h1>
    <p>Una pequeña sorpresa para cada día.</p>
    <form id="login" novalidate>
      <label class="field"><span>Correo</span><input class="input" type="email" name="email" autocomplete="username" inputmode="email" required></label>
      <label class="field"><span>Contraseña</span><input class="input" type="password" name="password" autocomplete="current-password" required></label>
      <p class="form-error" role="alert"></p>
      <button class="btn btn-gold" type="submit">Entrar</button>
      <button class="btn btn-quiet" type="button" id="forgot">He olvidado la contraseña</button>
      <button class="btn btn-quiet" type="button" id="first">Es mi primera vez</button>
    </form>
    <form id="signup" hidden novalidate>
      <p>Crea tu cuenta. Te hará falta la palabra secreta que te han dado.</p>
      <label class="field"><span>Tu correo</span><input class="input" type="email" name="email" autocomplete="username" inputmode="email" required></label>
      <label class="field"><span>Elige una contraseña (mínimo 8 caracteres)</span><input class="input" type="password" name="password" minlength="8" autocomplete="new-password" required></label>
      <label class="field"><span>Palabra secreta</span><input class="input" type="text" name="code" autocomplete="off" autocapitalize="off" required></label>
      <p class="form-error" role="alert"></p>
      <button class="btn btn-gold" type="submit">Crear mi cuenta</button>
      <button class="btn btn-quiet" type="button" id="back">Ya tengo cuenta</button>
    </form>
  </section>`;
  const form = $('#login');
  const err = $('.form-error', form);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    const email = form.email.value.trim(), password = form.password.value;
    if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'Revisa el correo.'; form.email.focus(); return; }
    if (!password) { err.textContent = 'Falta la contraseña.'; form.password.focus(); return; }
    const btn = form.querySelector('[type=submit]');
    btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Entrando…';
    try {
      await app.be.signIn(email, password);
      app.session = await app.be.session();
      if (app.session?.role) await app.refreshContext();
      app.invalidate();
      location.hash = '#/';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (e2) {
      err.textContent = e2.message || 'No se ha podido entrar.';
      btn.removeAttribute('aria-busy'); btn.textContent = 'Entrar';
    }
  });
  const su = $('#signup');
  const toggle = (show) => { su.hidden = !show; form.hidden = show; (show ? su.email : form.email).focus(); };
  $('#first').addEventListener('click', () => toggle(true));
  $('#back').addEventListener('click', () => toggle(false));
  su.addEventListener('submit', async (e) => {
    e.preventDefault();
    const e2 = $('.form-error', su); e2.textContent = '';
    const email = su.email.value.trim(), password = su.password.value, code = su.code.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { e2.textContent = 'Revisa el correo.'; su.email.focus(); return; }
    if (password.length < 8) { e2.textContent = 'La contraseña necesita al menos 8 caracteres.'; su.password.focus(); return; }
    if (!code) { e2.textContent = 'Falta la palabra secreta.'; su.code.focus(); return; }
    const btn = su.querySelector('[type=submit]');
    btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Creando…';
    try {
      const r = await app.be.signUpReader(email, password, code);
      if (r === 'confirm') {
        su.innerHTML = '<p>Te he mandado un correo para confirmar que es tuyo. Ábrelo desde este móvil, toca el enlace y volverás aquí.</p>';
        return;
      }
      location.hash = '#/'; location.reload();
    } catch (er) {
      e2.textContent = er.message || 'No se ha podido crear la cuenta.';
      btn.removeAttribute('aria-busy'); btn.textContent = 'Crear mi cuenta';
    }
  });
  $('#forgot').addEventListener('click', async () => {
    const email = form.email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'Escribe primero tu correo arriba.'; form.email.focus(); return; }
    try { await app.be.resetPassword(email); toast('Te he enviado un correo para cambiarla.'); } catch (e2) { err.textContent = e2.message; }
  });
}
