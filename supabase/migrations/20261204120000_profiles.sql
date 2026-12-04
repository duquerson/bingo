-- Anzeigename je Konto (Issue #3, ANM-02). Die Mail-Adresse steht nur in auth.users; dieses Schema ist über
-- die Datenbank-Schnittstelle nicht erreichbar, jede Person sieht ihre eigene über die Anmeldung.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  -- Die genaue Regel (2–20 Zeichen, ein Emoji zählt als eines) prüft die App; Postgres zählt Emojis als
  -- mehrere Zeichen. Die Datenbank hält nur grob dagegen, falls jemand die App umgeht.
  constraint display_name_length check (char_length(display_name) between 2 and 80),
  constraint display_name_trimmed check (display_name !~ '^\s|\s$')
);

alter table public.profiles enable row level security;

-- Nur die Person selbst liest, legt an und ändert ihren Namen. Wer im selben Spiel den Namen sieht, regelt #4/#5.
create policy "Eigenen Namen lesen" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy "Eigenen Namen anlegen" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

create policy "Eigenen Namen ändern" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Löschen nur mit dem Konto (docs/betrieb.md, „Konto auf Wunsch löschen“). Ohne Anmeldung gar kein Zugriff.
revoke all on public.profiles from anon;
revoke delete, truncate, references, trigger on public.profiles from authenticated;
