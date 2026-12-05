-- Befunde der unabhängigen Prüfung zu Issue #32. Eigene Migration, weil 20261205130000_games_proof_types.sql
-- schon in der Testdatenbank ist.

-- V3: Eine verschachtelte Liste wie {{photo},{video}} ist kein gültiger Nachweis. Bisher brach die Prüfung dabei mit
-- einem Fehler ab, statt sie abzulehnen; das Ergebnis war dasselbe, jetzt ist es ausdrücklich. `case`, weil
-- Postgres die Teile eines `and` in beliebiger Reihenfolge auswerten darf.
create or replace function public.proof_types_valid(types text[]) returns boolean
  language sql immutable set search_path = '' as $$
    select case when array_ndims(types) is distinct from 1 then false else
      cardinality(types) between 1 and 3
      and array_position(types, null) is null
      and types <@ array['none', 'photo', 'video', 'confirmation']
      and cardinality(types) = (select count(distinct t) from unnest(types) as t)
      and (types = array['none'] or not 'none' = any (types))
    end
  $$;

-- V4: Supabase gibt `authenticated` an neuen Tabellen voreingestellt auch TRUNCATE, TRIGGER und REFERENCES. Über die
-- Schnittstelle der App ist keins davon erreichbar; trotzdem gilt „was nicht ausdrücklich erlaubt ist, ist verboten“
-- (CONTRIBUTING.md, Abschnitt 4). Erst alles entziehen, dann genau die Rechte aus 20261205120000_games.sql und
-- 20261205130000_games_proof_types.sql neu vergeben.
revoke all on public.games, public.players from authenticated;
grant select, delete on public.games to authenticated;
grant insert (id, title, size, free_cell, shuffle_per_player, tasks_visible_before_start, default_proof_types, ends_on)
  on public.games to authenticated;
grant update (title, size, free_cell, shuffle_per_player, tasks_visible_before_start, default_proof_types, ends_on)
  on public.games to authenticated;
grant select on public.players to authenticated;
