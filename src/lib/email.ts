/**
 * Grobe Prüfung einer Mail-Adresse vor dem Verschicken (Issue #3, S14): etwas, ein @, etwas mit Punkt.
 * Ob es die Adresse wirklich gibt, zeigt erst die Mail; strenger zu prüfen würde gültige Adressen ablehnen.
 */
export function isValidEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());
}
