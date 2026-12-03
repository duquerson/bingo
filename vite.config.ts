import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/db/**/*.test.ts'],
    // Die Datenbank-Tests teilen sich eine lokale Supabase; nacheinander laufen sie vorhersehbar.
    fileParallelism: false,
  },
});
