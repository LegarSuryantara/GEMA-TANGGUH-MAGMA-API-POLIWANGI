/* Handler Web Push (VAPID) untuk Service Worker PWA GEMA-TANGGUH.
 * Seluruh pesan push berasal dari backend GEMA-TANGGUH dan wajib menyertakan
 * atribusi resmi "MAGMA Indonesia, PVMBG" serta disclaimer bukan kanal resmi PVMBG.
 */
self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title || "GEMA-TANGGUH — Informasi Bahaya Geologi";
  const body =
    payload.body ||
    "Periksa pembaruan informasi kebencanaan. Sumber: MAGMA Indonesia, PVMBG. Bukan kanal peringatan resmi PVMBG.";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: payload.eventId ? `magma-event-${payload.eventId}` : "gema-tangguh-alert",
      data: { url: payload.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
