-- Mehrere Nachweise als Voreinstellung (Issue #32, Nachtrag vom 05.12.2026; BRT-04 neu): statt eines Nachweises eine
-- Liste. Eigene Migration, weil 20261205120000_games.sql schon in der Testdatenbank ist. Die alte Spalte fällt
-- gleich weg: Sie war nie in der echten Datenbank, beide Migrationen kommen dort zusammen an.

-- Gültig ist „Keiner“ allein oder eins bis drei aus Foto, Video, Bestätigung, ohne doppelte und ohne leere Einträge.
create function public.proof_types_valid(types text[]) returns boolean
  language sql immutable set search_path = '' as $$
    select cardinality(types) between 1 and 3
      and array_position(types, null) is null
      and types <@ array['none', 'photo', 'video', 'confirmation']
      and cardinality(types) = (select count(distinct t) from unnest(types) as t)
      and (types = array['none'] or not 'none' = any (types))
  $$;

alter table public.games add column default_proof_types text[] not null default array['none'];
-- Das Übertragen ist selbst eine Änderung; bei gestarteten oder beendeten Spielen lehnte die Sperre es sonst ab.
alter table public.games disable trigger games_check_change;
update public.games set default_proof_types = array[default_proof_type];
alter table public.games enable trigger games_check_change;
alter table public.games add constraint default_proof_types_valid check (public.proof_types_valid(default_proof_types));
alter table public.games drop column default_proof_type;

-- Sperre nach dem Start wie bisher, jetzt mit der Liste (sonst unverändert aus 20261205120000_games.sql).
create or replace function public.check_game_change() returns trigger
  language plpgsql set search_path = '' as $$
  begin
    if new.ends_on is not null and new.ends_on <= public.berlin_today()
       and (tg_op = 'INSERT' or new.ends_on is distinct from old.ends_on) then
      raise exception 'ends_on_not_in_future' using errcode = 'check_violation';
    end if;
    if tg_op = 'UPDATE' and old.started_at is not null then
      if old.ends_on is not null and old.ends_on < public.berlin_today() then
        raise exception 'game_ended' using errcode = 'check_violation';
      end if;
      if (new.size, new.free_cell, new.shuffle_per_player, new.tasks_visible_before_start, new.default_proof_types)
         is distinct from
         (old.size, old.free_cell, old.shuffle_per_player, old.tasks_visible_before_start, old.default_proof_types) then
        raise exception 'game_started' using errcode = 'check_violation';
      end if;
    end if;
    return new;
  end
  $$;

-- Rechte an der neuen Spalte wie an der alten (die Rechte an der alten fallen mit ihr weg).
grant insert (default_proof_types), update (default_proof_types) on public.games to authenticated;
