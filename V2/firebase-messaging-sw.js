self.addEventListener('push', e => {
  const d = (e.data && e.data.json().data) || {};
  e.waitUntil(self.registration.showNotification(d.title || 'رفيق الصلاة', { body: d.body || '', icon: 'icon-192.png', dir: 'rtl' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.openWindow('./'));
});
