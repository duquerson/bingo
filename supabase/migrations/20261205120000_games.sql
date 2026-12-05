-- Spiele und ihre Mitspieler (Issue #32; BRT-01 bis BRT-06 ohne Aufgaben, die kommen mit #33).
-- Rechte prüft die Datenbank selbst (CONTRIBUTING.md, Abschnitt 4): Mitspieler sehen ihr Spiel, nur der Ersteller
-- ändert oder löscht es, Fremde sehen nichts. Was nach dem Start gesperrt ist, prüft ein Trigger.

create table public.games (
  -- Die App erzeugt die Kennung selbst, damit ein nach einem Funkloch wiederholtes Anlegen kein zweites Spiel
  -- ergibt (Szenario G4): Die Wiederholung scheitert dann an der schon vergebenen Kennung.
  id uuid primary key default gen_random_uuid(),
  -- Wer das Konto löscht, löscht seine Spiele mit (wie den Anzeigenamen); genauer regelt das #45.
  creator_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  size smallint not null default 5,
  free_cell boolean not null default false,
  shuffle_per_player boolean not null default true,
  tasks_visible_before_start boolean not null default false,
  default_proof_type text not null default 'none',
  -- Nur der Tag; das Spiel endet um 23:59 Uhr deutscher Zeit an diesem Tag (Szenario G2).
  ends_on date,
  -- Gesetzt beim Start (#6); bis dahin ist das Spiel in Vorbereitung.
  started_at timestamptz,
  created_at timestamptz not null default now(),
  -- Die genaue Regel (höchstens 60 Zeichen, ein Emoji zählt als eines) prüft die App, wie beim Anzeigenamen
  -- (docs/entscheidungen.md, 2026-12-04, Nr. 4). Die Datenbank hält nur grob dagegen.
  constraint title_length check (char_length(title) between 1 and 240),
  constraint title_trimmed check (title !~ '^\s|\s$'),
  constraint size_range check (size between 3 and 7),
  constraint free_cell_only_odd check (not free_cell or size % 2 = 1),
  constraint default_proof_type_known check (default_proof_type in ('none', 'photo', 'video', 'confirmation'))
);

create table public.players (
  game_id uuid not null references public.games (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (game_id, user_id)
);

create index players_user_id on public.players (user_id);
create index games_creator_id on public.games (creator_id);

-- Heute nach deutscher Zeit; danach richten sich Enddatum und Spielende.
create function public.berlin_today() returns date
  language sql stable set search_path = '' as $$ select (now() at time zone 'Europe/Berlin')::date $$;

-- Ob die angemeldete Person in diesem Spiel mitspielt. „security definer“, weil die Zugriffsregel von players
-- sonst sich selbst abfragen würde und Postgres das als Endlosschleife ablehnt.
create function public.is_player(game uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.players where game_id = game and user_id = (select auth.uid()))
  $$;

revoke all on function public.is_player(uuid) from public, anon;
grant execute on function public.is_player(uuid) to authenticated;
revoke all on function public.berlin_today() from public, anon;
grant execute on function public.berlin_today() to authenticated, service_role;

-- Der Ersteller ist automatisch Mitspieler (Akzeptanzkriterium 1). „security definer“, weil niemand sonst
-- Mitspieler eintragen darf; das Einladen kommt mit #36.
create function public.add_creator_as_player() returns trigger
  language plpgsql security definer set search_path = '' as $$
  begin
    insert into public.players (game_id, user_id) values (new.id, new.creator_id);
    return new;
  end
  $$;

create trigger games_add_creator_as_player after insert on public.games
  for each row execute function public.add_creator_as_player();

-- Sperren nach Start und Ende (BRT-05 mit dem Satz aus #32) und das Enddatum in der Zukunft (BRT-06). Die
-- Meldungen sind fest, damit die App sie erkennt (src/lib/games.ts).
create function public.check_game_change() returns trigger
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
      if (new.size, new.free_cell, new.shuffle_per_player, new.tasks_visible_before_start, new.default_proof_type)
         is distinct from
         (old.size, old.free_cell, old.shuffle_per_player, old.tasks_visible_before_start, old.default_proof_type) then
        raise exception 'game_started' using errcode = 'check_violation';
      end if;
    end if;
    return new;
  end
  $$;

create trigger games_check_change before insert or update on public.games
  for each row execute function public.check_game_change();

alter table public.games enable row level security;
alter table public.players enable row level security;

-- Der Ersteller zusätzlich ausdrücklich: Beim Anlegen liest die App das Spiel zurück, bevor der Trigger ihn als
-- Mitspieler eingetragen hat.
create policy "Mitspieler sehen ihr Spiel" on public.games
  for select to authenticated using (creator_id = (select auth.uid()) or (select public.is_player(id)));

create policy "Angemeldete legen eigene Spiele an" on public.games
  for insert to authenticated with check (creator_id = (select auth.uid()) and started_at is null);

create policy "Nur der Ersteller ändert sein Spiel" on public.games
  for update to authenticated
  using (creator_id = (select auth.uid())) with check (creator_id = (select auth.uid()));

create policy "Nur der Ersteller löscht sein Spiel vor dem Start" on public.games
  for delete to authenticated using (creator_id = (select auth.uid()) and started_at is null);

create policy "Mitspieler sehen die Mitspieler ihres Spiels" on public.players
  for select to authenticated using ((select public.is_player(game_id)));

-- Rechte ausdrücklich vergeben (docs/entscheidungen.md, 2026-12-04, Nr. 11). Ersteller, Start und Anlegezeit
-- setzt niemand über die Schnittstelle selbst: Ohne Recht an diesen Spalten kann man sie weder beim Anlegen
-- noch später ändern, also auch kein Spiel selbst starten (das kommt mit #6) oder weitergeben.
revoke all on public.games, public.players from anon;
grant select, delete on public.games to authenticated;
grant insert (id, title, size, free_cell, shuffle_per_player, tasks_visible_before_start, default_proof_type, ends_on)
  on public.games to authenticated;
grant update (title, size, free_cell, shuffle_per_player, tasks_visible_before_start, default_proof_type, ends_on)
  on public.games to authenticated;
-- Mitspieler kommen nur über den Ersteller-Trigger dazu; Einladen (#36) und Austreten (#37) folgen.
grant select on public.players to authenticated;
-- Für Verwaltung und Tests; dieser Schlüssel steht nie in der App (docs/betrieb.md, „Zugangsschlüssel“).
grant select, insert, update, delete on public.games, public.players to service_role;
