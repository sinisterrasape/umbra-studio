// Solo avisos. No guarda páginas ni vídeos: la app siempre es la última versión publicada.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* aviso sin datos */ }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Umbra Studio', { body: d.texto || 'Hay novedades en tus vídeos', tag: d.marca || d.id || d.ruta, renotify: !!(d.marca || d.id || d.ruta), icon: '/app/icono-192.png', badge: '/app/insignia.png', data: { id: d.id, ruta: d.ruta } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { id, ruta: otra } = e.notification.data || {}, ruta = /^#\/(usuarios|publisher(\/canales)?)$/.test(otra) ? otra : id ? `#/v/${encodeURIComponent(id)}` : '#/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((v) => {
    if (!v[0]) return self.clients.openWindow(`/${ruta}`);
    v[0].postMessage({ ir: ruta });
    return v[0].focus();
  }));
});
