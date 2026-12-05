// Regeln für Anzeigename und Mail-Adresse (Issue #3, F4, S14, S15) und die Einstellungen der Anmelde-Mail (F1).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkDisplayName } from '../../src/lib/displayName';
import { isValidEmail } from '../../src/lib/email';

describe('Anzeigename', () => {
  it('2 bis 20 Zeichen sind erlaubt', () => {
    expect(checkDisplayName('Bo')).toEqual({ ok: true, name: 'Bo' });
    expect(checkDisplayName('a'.repeat(20))).toEqual({ ok: true, name: 'a'.repeat(20) });
  });

  it('S15 ein Zeichen oder 21 Zeichen sind zu wenig bzw. zu viel', () => {
    expect(checkDisplayName('A').ok).toBe(false);
    expect(checkDisplayName('a'.repeat(21)).ok).toBe(false);
  });

  it('S15 Leerzeichen am Anfang und Ende werden entfernt', () => {
    expect(checkDisplayName(' Anna ')).toEqual({ ok: true, name: 'Anna' });
    expect(checkDisplayName('   A   ').ok).toBe(false);
  });

  it('ein Emoji zählt als ein Zeichen', () => {
    expect(checkDisplayName('Anna ⛷️')).toEqual({ ok: true, name: 'Anna ⛷️' });
    expect(checkDisplayName('⛷️👨‍👩‍👧‍👦').ok).toBe(true);
    expect(checkDisplayName('👨‍👩‍👧‍👦'.repeat(20)).ok).toBe(true);
    expect(checkDisplayName('👨‍👩‍👧‍👦'.repeat(21)).ok).toBe(false);
  });
});

describe('Mail-Adresse', () => {
  it('erkennt gültige Adressen, auch mit Leerzeichen am Rand', () => {
    expect(isValidEmail('anna@example.org')).toBe(true);
    expect(isValidEmail(' anna@example.org ')).toBe(true);
  });

  it('S14 lehnt unvollständige Adressen ab', () => {
    for (const input of ['anna@', 'anna', '@example.org', 'anna@example', 'an na@example.org', '']) {
      expect(isValidEmail(input), input).toBe(false);
    }
  });
});

describe('Anmelde-Mail (lokale Einstellungen wie im Betrieb)', () => {
  const config = readFileSync(new URL('../../supabase/config.jsonc', import.meta.url), 'utf8');
  const template = readFileSync(new URL('../../supabase/templates/anmelde-code.html', import.meta.url), 'utf8');

  it('der Code hat 6 Stellen und gilt eine Stunde', () => {
    expect(config).toMatch(/"otp_length": 6,/);
    expect(config).toMatch(/"otp_expiry": 3600,/);
  });

  it('neue und bestehende Konten bekommen dieselbe Mail', () => {
    expect(config.match(/"subject": "Dein Pisten-Bingo-Code: \{\{ \.Token \}\}"/g)).toHaveLength(2);
    expect(config.match(/"content_path": "\.\/supabase\/templates\/anmelde-code\.html"/g)).toHaveLength(2);
  });

  it('die Mail ist ein vollständiges Dokument auf Deutsch', () => {
    expect(template).toMatch(/^<!doctype html>/i);
    expect(template).toContain('<html lang="de">');
    expect(template).toContain('<meta charset="utf-8">');
  });

  it('die Anleitung für den Betrieb nennt dieselben Werte wie die lokale Supabase', () => {
    const operations = readFileSync(new URL('../../docs/betrieb.md', import.meta.url), 'utf8');
    expect(operations).toContain('`Dein Pisten-Bingo-Code: {{ .Token }}`');
    expect(operations).toMatch(/Email OTP Expiration.*`3600`/);
    expect(operations).toMatch(/Email OTP Length.*`6`/);
  });

  it('die Mail enthält Code und Link in die App', () => {
    expect(template).toContain('{{ .Token }}');
    expect(template).toContain('href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=email"');
  });
});
