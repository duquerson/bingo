-- Rechte an profiles ausdrücklich vergeben (Issue #3, Fund aus der Vorschau): Online bekommen neue Tabellen keine
-- Rechte von selbst, die erste Migration hatte nur entzogen. Welche Zeilen jemand sieht, regeln weiter die
-- Zugriffsregeln aus 20261204120000_profiles.sql. Eigene Migration, weil die erste schon in der Testdatenbank ist.
grant select, insert, update on public.profiles to authenticated;
-- Für Verwaltung und Tests; dieser Schlüssel steht nie in der App (docs/betrieb.md, „Zugangsschlüssel“).
grant select, insert, update, delete on public.profiles to service_role;
