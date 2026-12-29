self.addEventListener('push', e => {
  const d = (e.data && e.data.json().data) || {};
  e.waitUntil(clients.matchAll({ type: 'window' }).then(list => list.forEach(c => c.postMessage('new'))));
  e.waitUntil(self.registration.showNotification(d.title || 'رفيق الصلاة', { body: d.body || '', icon: 'icon-192.png', badge: 'badge-96.png', dir: 'rtl' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.openWindow('./'));
});
self.addEventListener('fetch', () => {});
