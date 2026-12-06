// Notificaciones push en el navegador (PWA). Requiere HTTPS y la clave pública VAPID.
function urlB64ToUint8Array(base64) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function pushSupport() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    return { ok: false, reason: ios ? 'En iPhone, primero añade la web a la pantalla de inicio (Compartir → Añadir a inicio) y ábrela desde ahí.' : 'Este navegador no admite notificaciones.' };
  }
  if (Notification.permission === 'denied') return { ok: false, reason: 'Las notificaciones están bloqueadas en los ajustes del navegador.' };
  return { ok: true };
}

export async function currentSubscription() {
  if (!('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

export async function enablePush(backend) {
  if (!backend.vapidPublicKey) throw new Error('Las notificaciones todavía no están configuradas.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Sin permiso no puedo avisarte. Puedes activarlo cuando quieras.');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(backend.vapidPublicKey) });
  await backend.savePush(sub.toJSON());
  return sub;
}

export async function disablePush(backend) {
  const sub = await currentSubscription();
  if (!sub) return;
  await backend.deletePush(sub.endpoint).catch(() => {});
  await sub.unsubscribe();
}
