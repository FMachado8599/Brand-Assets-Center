/*
 * Service worker de la app del celu: recibe los avisos (Web Push) y los muestra; al tocar uno abre la
 * app en la pantalla del aviso. No guarda nada en caché: la app siempre se carga de la red.
 * Lo registra components/celu/useAvisos.ts; los avisos los manda lib/avisos/push.server.ts.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let aviso = {};
  try {
    aviso = event.data ? event.data.json() : {};
  } catch {
    aviso = { cuerpo: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(aviso.titulo || "Herramientas", {
      body: aviso.cuerpo || "",
      icon: "/pwa/icon-192.png",
      badge: "/pwa/icon-192.png",
      tag: aviso.etiqueta || undefined,
      renotify: Boolean(aviso.etiqueta),
      data: { url: aviso.url || "/celu" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = new URL((event.notification.data && event.notification.data.url) || "/celu", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
      for (const v of ventanas) {
        if (new URL(v.url).origin === self.location.origin && "focus" in v) {
          return v.focus().then((f) => (f && "navigate" in f ? f.navigate(destino) : f));
        }
      }
      return self.clients.openWindow(destino);
    })
  );
});
