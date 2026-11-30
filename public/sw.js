// ASHWORKS service worker: shows push notifications even when the site is
// closed, and opens the right page when one is tapped. It caches nothing, so pages are always fresh.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

// The push carries { title, body, url } (supabase/functions/send-push).
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "ASHWORKS", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "ASHWORKS", {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      dir: "auto",
      lang: "ar",
      data: { url: data.url || "/ar/notifications" },
    }),
  );
});

// Tapping a notification focuses an open ASHWORKS window on that page, or opens a new one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(
    event.notification.data?.url || "/ar",
    self.location.origin,
  ).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin && "focus" in w) {
          await w.navigate(url);
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
