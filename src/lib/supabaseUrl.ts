/**
 * Prüft die Adresse der Datenbank, mit der die App gebaut wird; `null` heißt in Ordnung, sonst ein Satz für den Ablauf.
 * Erlaubt ist nur die Grundadresse ohne Pfad (z. B. ohne „/rest/v1“), weil die App selbst „/auth/v1/…“ anhängt.
 */
export function checkSupabaseUrl(url: string | undefined): string | null {
  const valid = url !== undefined && /^(https:\/\/[a-z0-9]+\.supabase\.co|http:\/\/127\.0\.0\.1:\d+)$/.test(url);
  return valid
    ? null
    : `VITE_SUPABASE_URL ist „${url ?? ''}“, erwartet ist nur die Grundadresse wie https://<kennung>.supabase.co, ohne /rest/v1 und ohne Schrägstrich am Ende (docs/betrieb.md, Schritt B5).`;
}
