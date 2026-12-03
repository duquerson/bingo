// Service Worker der App (Issue #1): macht die App installierbar.
// Bewusst noch ohne Zwischenspeicher; das Arbeiten ohne Netz kommt mit eigenem Issue (#11).

self.addEventListener('install', () => {
  // Neue Fassung sofort übernehmen, statt zu warten, bis alle Fenster der App geschlossen sind.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
