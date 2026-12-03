import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** Linter-Regeln nach CONTRIBUTING.md, Abschnitt 2. */
export default tseslint.config(
  { ignores: ['dist', 'playwright-report', 'test-results', 'supabase'] },
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  // Unterdrückungen nur mit Begründung (CONTRIBUTING.md, Abschnitt 2): `// eslint-disable-line regel -- warum`.
  comments.recommended,
  {
    rules: { '@eslint-community/eslint-comments/require-description': 'error' },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 12],
      'no-empty': ['error', { allowEmptyCatch: false }],
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': 'allow-with-description' }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    // Die App läuft im Browser; Node-Globale wie `process` gibt es dort nicht.
    languageOptions: { globals: globals.browser },
    rules: { 'no-console': 'error' },
  },
  {
    files: ['tests/**/*.ts'],
    // describe-Blöcke fassen mehrere Tests zusammen und dürfen länger sein.
    rules: { 'max-lines-per-function': 'off' },
  },
  {
    files: ['public/sw.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.serviceworker },
    rules: { 'no-console': 'error' },
  },
);
