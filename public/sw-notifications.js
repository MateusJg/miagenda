/* Service Worker Notification & Push Handler for MiAgenda */
const iconURL = new URL('pwa-192x192.png', self.registration.scope).href;

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Recordatorio de MiAgenda',
    body: 'Tienes un evento o toma programada.',
    tag: 'claria-reminder',
    data: {},
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: iconURL,
    badge: iconURL,
    tag: payload.tag || 'claria-reminder',
    renotify: true,
    requireInteraction: true,
    vibrate: [200, 100, 200],
    data: payload.data || {},
    actions: [],
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'SHOW_NOTIFICATION') {
    return;
  }

  const { title, body, tag, data, actions } = event.data.payload || {};
  event.waitUntil(
    self.registration.showNotification(title || 'MiAgenda', {
      body: body || '',
      icon: iconURL,
      badge: iconURL,
      tag: tag || `claria-${Date.now()}`,
      renotify: true,
      requireInteraction: true,
      vibrate: [200, 100, 200],
      data: data || {},
      actions: [],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action || 'open';
  const data = notification.data || {};
  notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const clientList = windows.filter((client) => client.url.startsWith(self.registration.scope));
      for (const client of clientList) {
        client.postMessage({
          type: 'NOTIFICATION_ACTION',
          action,
          data,
        });
      }

      if (action === 'open' || clientList.length === 0) {
        for (const client of clientList) {
          if ('focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(self.registration.scope);
        }
      }
      return undefined;
    })
  );
});
