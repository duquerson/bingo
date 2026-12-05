-- Aufgaben auf dem Brett (Issue #33; BRT-01 Aufgaben, BRT-04 Nachweis je Feld, BRT-05, SPL-06 Stichwort).
-- Rechte prüft die Datenbank selbst (CONTRIBUTING.md, Abschnitt 4): Nur der Ersteller füllt, tauscht und leert Felder,
-- und nur vor dem Start; danach korrigiert er nur Text und Stichwort. Mitspieler lesen die Aufgaben erst nach dem Start
-- oder, wenn der Schalter an ist, schon vorher; Fremde nie.

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games (id) on delete cascade,
  -- Feld von oben links ab 0. Beide leer: „Nicht mehr auf dem Brett“ (nach dem Verkleinern oder dem Freifeld).
  row_index smallint,
  column_index smallint,
  -- Die genaue Regel (höchstens 120 bzw. 12 Zeichen, ein Emoji zählt als eines) prüft die App, wie beim Titel
  -- (docs/entscheidungen.md, 2026-12-05, Nr. 4). Die Datenbank hält nur grob dagegen.
  text text not null,
  -- Nur bei 6×6 und 7×7 nötig; leer heißt „noch kein Stichwort“.
  keyword text,
  proof_types text[] not null,
  created_at timestamptz not null default now(),
  constraint position_complete check ((row_index is null) = (column_index is null)),
  constraint position_range check (row_index between 0 and 6 and column_index between 0 and 6),
  constraint text_length check (char_length(text) between 1 and 480),
  constraint text_trimmed check (text !~ '^\s|\s$'),
  constraint keyword_length check (char_length(keyword) between 1 and 48),
  constraint keyword_trimmed check (keyword !~ '^\s|\s$'),
  constraint proof_types_valid check (public.proof_types_valid(proof_types)),
  -- Erst am Ende der Transaktion geprüft, damit Tauschen zwei Aufgaben nacheinander verschieben kann. Aufgaben ohne
  -- Feld stören sich nicht, weil leere Werte in Postgres nie gleich sind.
  constraint one_task_per_cell unique (game_id, row_index, column_index) deferrable initially deferred
);

create index tasks_game_id on public.tasks (game_id);

-- Sperren nach Start und Ende (BRT-05) und nur Felder, die es auf dem Brett gibt. Die Meldungen sind fest, wie bei
-- games (src/lib/games.ts). Das Leeren regelt die Zugriffsregel unten, kein Trigger: Sonst ließe sich ein Konto mit
-- laufenden Spielen nicht mehr löschen (docs/betrieb.md, „Konto auf Wunsch löschen“).
create function public.check_task_change() returns trigger
  language plpgsql set search_path = '' as $$
  declare
    game public.games;
  begin
    select * into game from public.games where id = new.game_id;
    if game.started_at is not null then
      if game.ends_on is not null and game.ends_on < public.berlin_today() then
        raise exception 'game_ended' using errcode = 'check_violation';
      end if;
      if tg_op = 'INSERT' or (new.row_index, new.column_index, new.proof_types) is distinct from
                             (old.row_index, old.column_index, old.proof_types) then
        raise exception 'game_started' using errcode = 'check_violation';
      end if;
    end if;
    if new.row_index is not null and (new.row_index >= game.size or new.column_index >= game.size
       or (game.free_cell and new.row_index = game.size / 2 and new.column_index = game.size / 2)) then
      raise exception 'cell_not_on_board' using errcode = 'check_violation';
    end if;
    return new;
  end
  $$;

create trigger tasks_check_change before insert or update on public.tasks
  for each row execute function public.check_task_change();

-- Verkleinern oder Freifeld zuschalten: Aufgaben ohne Platz kommen nach „Nicht mehr auf dem Brett“, nichts geht
-- verloren (Szenarien B5, G5). Größe und Freifeld ändern sich nur vor dem Start (check_game_change).
create function public.park_tasks_off_board() returns trigger
  language plpgsql set search_path = '' as $$
  begin
    update public.tasks set row_index = null, column_index = null
      where game_id = new.id and row_index is not null
        and (row_index >= new.size or column_index >= new.size
             or (new.free_cell and row_index = new.size / 2 and column_index = new.size / 2));
    return null;
  end
  $$;

create trigger games_park_tasks after update of size, free_cell on public.games
  for each row execute function public.park_tasks_off_board();

-- Tauschen zweier Felder in einem Schritt (Szenario B4): Text, Stichwort und Nachweis wandern mit; ist das andere Feld
-- leer, wird die Aufgabe dorthin verschoben. Läuft mit den Rechten der aufrufenden Person, also gelten Zugriffsregeln
-- und Sperren wie bei jeder anderen Änderung; was sie nicht ändern darf, meldet die Funktion als Fehler.
create function public.swap_cells(game uuid, from_row int, from_column int, to_row int, to_column int) returns void
  language plpgsql set search_path = '' as $$
  declare
    first_id uuid;
    second_id uuid;
  begin
    select id into first_id from public.tasks
      where game_id = game and row_index = from_row and column_index = from_column for update;
    select id into second_id from public.tasks
      where game_id = game and row_index = to_row and column_index = to_column for update;
    if first_id is null and second_id is null then
      raise exception 'cells_empty' using errcode = 'check_violation';
    end if;
    if first_id is not null then
      update public.tasks set row_index = to_row, column_index = to_column where id = first_id;
      if not found then raise exception 'not_allowed' using errcode = 'insufficient_privilege'; end if;
    end if;
    if second_id is not null then
      update public.tasks set row_index = from_row, column_index = from_column where id = second_id;
      if not found then raise exception 'not_allowed' using errcode = 'insufficient_privilege'; end if;
    end if;
  end
  $$;

revoke all on function public.swap_cells(uuid, int, int, int, int) from public, anon;
grant execute on function public.swap_cells(uuid, int, int, int, int) to authenticated;

alter table public.tasks enable row level security;

-- Die Abfragen auf games unterliegen deren eigener Zugriffsregel: Wer ein Spiel nicht sieht, sieht auch seine
-- Aufgaben nicht.
create policy "Ersteller und Mitspieler sehen die Aufgaben" on public.tasks
  for select to authenticated using (exists (
    select 1 from public.games g where g.id = game_id
      and (g.creator_id = (select auth.uid()) or g.started_at is not null or g.tasks_visible_before_start)));

create policy "Nur der Ersteller füllt Felder vor dem Start" on public.tasks
  for insert to authenticated with check (exists (
    select 1 from public.games g where g.id = game_id and g.creator_id = (select auth.uid()) and g.started_at is null));

create policy "Nur der Ersteller ändert Aufgaben" on public.tasks
  for update to authenticated
  using (exists (select 1 from public.games g where g.id = game_id and g.creator_id = (select auth.uid())))
  with check (exists (select 1 from public.games g where g.id = game_id and g.creator_id = (select auth.uid())));

create policy "Nur der Ersteller leert Felder vor dem Start" on public.tasks
  for delete to authenticated using (exists (
    select 1 from public.games g where g.id = game_id and g.creator_id = (select auth.uid()) and g.started_at is null));

-- Für „Tom bereitet das Brett noch vor.“: Mitspieler lesen den Anzeigenamen des Erstellers. Die Abfrage auf games
-- liefert nur Spiele, in denen man selbst mitspielt. Wer die Namen aller Mitspieler sieht, regelt #36.
create policy "Mitspieler sehen den Namen des Erstellers" on public.profiles
  for select to authenticated using (exists (select 1 from public.games g where g.creator_id = profiles.id));

-- Rechte ausdrücklich und nur an einzelnen Spalten (docs/entscheidungen.md, 2026-12-05, Nr. 15): Spiel und
-- Anlegezeit einer Aufgabe ändert niemand über die Schnittstelle.
revoke all on public.tasks from anon, authenticated;
grant select, delete on public.tasks to authenticated;
grant insert (id, game_id, row_index, column_index, text, keyword, proof_types) on public.tasks to authenticated;
grant update (row_index, column_index, text, keyword, proof_types) on public.tasks to authenticated;
-- Für Verwaltung und Tests; dieser Schlüssel steht nie in der App (docs/betrieb.md, „Zugangsschlüssel“).
grant select, insert, update, delete on public.tasks to service_role;
