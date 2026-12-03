/**
 * Meldet den Service Worker an, damit sich die App auf dem Home-Bildschirm installieren lässt.
 * Nur im fertigen Bau: Im Entwicklungsmodus würde er alte Stände festhalten und verwirren.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return;
  }
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      // Ohne Service Worker läuft die App weiter, nur nicht installierbar; der Fehler bleibt in der Konsole sichtbar.
      reportError(error);
    });
  });
}
