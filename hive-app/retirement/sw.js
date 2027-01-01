// Replace the standalone HIVE worker without caching a new login or member page.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => /^hive-(app|static)-/.test(k)).map(k => caches.delete(k)));
  await self.clients.claim();
  // This registration belongs to the retired member host only.
  try {
    for (const previous of await self.registration.getNotifications()) previous.close();
  } catch {
    // Devices without notification support still need to leave the old app.
  }
  const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
  await Promise.allSettled(windows.filter(w => !new URL(w.url).pathname.includes('hoodie-studio'))
    .map(w => w.navigate('/hive')));
})()));
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/hive'));
});
