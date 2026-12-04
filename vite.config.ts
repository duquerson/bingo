import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { checkSupabaseUrl } from './src/lib/supabaseUrl';

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    // Eine falsche Adresse fällt sonst erst auf, wenn sich jemand anmelden will (Fund aus der Vorschau zu #3).
    const problem = checkSupabaseUrl(loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL);
    if (problem) throw new Error(problem);
  }
  return {
    plugins: [react()],
    test: {
      include: ['tests/unit/**/*.test.ts', 'tests/db/**/*.test.ts'],
      // Die Datenbank-Tests teilen sich eine lokale Supabase; nacheinander laufen sie vorhersehbar.
      fileParallelism: false,
    },
  };
});
