import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!url || !key) {
  // Ohne diese Werte kann die App nichts; lieber gleich laut scheitern als später mit unklaren Fehlern.
  throw new Error('VITE_SUPABASE_URL und VITE_SUPABASE_PUBLISHABLE_KEY fehlen (README, „App lokal auf dem Mac starten“).');
}

/**
 * Zugang der App zur Datenbank. Die Anmeldung bleibt im Speicher des Geräts, bis man sich abmeldet (Issue #3, F2);
 * den Link aus der Mail wertet `consumeSignInLink` selbst aus, deshalb `detectSessionInUrl: false`.
 */
export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
