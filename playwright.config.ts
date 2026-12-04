import { defineConfig, devices } from '@playwright/test';
import { localSupabase } from './tests/support/local-supabase';

// Der Bau für die Rauchtests spricht mit der lokalen Supabase (`npm run db:start`), nie mit einer echten.
const supabase = localSupabase();

/** Rauchtests mit WebKit (Safari-Technik) in iPhone-Größe gegen den fertigen Bau der App (CONTRIBUTING.md, Abschnitt 3). */
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'iphone-webkit',
      use: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } },
    },
  ],
  // Gegen den Bau statt gegen den Entwicklungsserver, weil der Service Worker nur im Bau registriert wird.
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    env: { VITE_SUPABASE_URL: supabase.API_URL, VITE_SUPABASE_PUBLISHABLE_KEY: supabase.PUBLISHABLE_KEY },
  },
});
