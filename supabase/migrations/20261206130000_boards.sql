-- Spiel starten und Felder ohne Nachweis abhaken (Issue #6; SPL-01, SPL-02, SPL-06, BRT-03). Rechte prüft die Datenbank
-- selbst (CONTRIBUTING.md, Abschnitt 4): Nur der Ersteller startet; jeder hakt nur auf seinem eigenen Brett ab, nur
-- solange das Spiel läuft und nur Felder ohne Nachweis; Bretter sehen nur Mitspieler desselben Spiels; die Anordnung
-- ändert nach dem Start niemand.

-- Das Brett eines Mitspielers: je Aufgabe ihr Feld auf seinem Brett und, wenn abgehakt, wann (für #7). Hängt an seiner
-- Zeile in players und geht beim Entfernen und Austreten mit ihr weg (docs/entscheidungen.md, 2026-12-05, #37).
-- Das Freifeld hat keine Zeile; es ist immer erledigt.
create table public.board_cells (
  game_id uuid not null,
  user_id uuid not null,
  task_id uuid not null references public.tasks (id) on delete cascade,
  row_index smallint not null,
  column_index smallint not null,
  checked_at timestamptz,
  primary key (game_id, user_id, task_id),
  foreign key (game_id, user_id) references public.players (game_id, user_id) on delete cascade,
  constraint one_task_per_board_cell unique (game_id, user_id, row_index, column_index)
);

create index board_cells_task_id on public.board_cells (task_id);

-- Verteilt die Aufgaben des Bretts auf das Brett eines Mitspielers: mit eigener Anordnung zufällig auf alle Felder
-- außer dem Freifeld, sonst wie beim Ersteller. Aufgaben unter „Nicht mehr auf dem Brett“ kommen nicht ins Spiel (G11).
-- Der Zufall kommt aus gen_random_uuid() (sichere Zufallsquelle), nicht aus random(), das sich vorhersagen lässt.
-- Hat die Person schon ein Brett, bleibt es (V19).
create function public.deal_board(target public.games, player uuid) returns void
  language plpgsql volatile security definer set search_path = '' as $$
  begin
    if exists (select 1 from public.board_cells b where b.game_id = target.id and b.user_id = player) then
      return;
    end if;
    if target.shuffle_per_player then
      insert into public.board_cells (game_id, user_id, task_id, row_index, column_index)
      select target.id, player, shuffled.id, cells.row_index, cells.column_index
      from (
        select t.id, row_number() over (order by gen_random_uuid()) as number
        from public.tasks t where t.game_id = target.id and t.row_index is not null
      ) as shuffled
      join (
        select r as row_index, c as column_index, row_number() over (order by r, c) as number
        from generate_series(0, target.size - 1) as r, generate_series(0, target.size - 1) as c
        where not (target.free_cell and r = target.size / 2 and c = target.size / 2)
      ) as cells on cells.number = shuffled.number;
    else
      insert into public.board_cells (game_id, user_id, task_id, row_index, column_index)
      select target.id, player, t.id, t.row_index, t.column_index
      from public.tasks t where t.game_id = target.id and t.row_index is not null;
    end if;
  end
  $$;

-- Beim Start bekommt jeder Mitspieler sein Brett (S1, S2). Als Trigger, damit es auf jedem Weg zum Start gilt.
create function public.deal_boards_on_start() returns trigger
  language plpgsql security definer set search_path = '' as $$
  begin
    perform public.deal_board(new, p.user_id) from public.players p where p.game_id = new.id;
    return null;
  end
  $$;

create trigger games_deal_boards after update of started_at on public.games
  for each row when (old.started_at is null and new.started_at is not null)
  execute function public.deal_boards_on_start();

-- Wer nach dem Start beitritt oder wieder beitritt, bekommt beim Beitritt ein neues, leeres Brett (S3, S9). Beitreten
-- und Starten sperren dieselbe Zeile in games (join_game, start_game); so bekommt jeder genau ein Brett.
create function public.deal_board_on_join() returns trigger
  language plpgsql security definer set search_path = '' as $$
  declare
    target public.games;
  begin
    select * into target from public.games g where g.id = new.game_id;
    if target.started_at is not null then
      perform public.deal_board(target, new.user_id);
    end if;
    return null;
  end
  $$;

create trigger players_deal_board after insert on public.players
  for each row execute function public.deal_board_on_join();

-- „Spiel starten“ (S1, S3, V13, V14, G8): nur der Ersteller, nur wenn kein Feld leer ist (bei 6×6 und 7×7 auch kein
-- Stichwort, wie „Noch … Felder ohne Aufgabe“ in der App) und das Enddatum nicht vorbei ist. Ein zweites Starten
-- (Doppeltipp, zwei Geräte) ändert nichts. Die Meldungen sind fest, damit die App sie erkennt (src/lib/boards.ts).
create function public.start_game(game uuid) returns void
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    target public.games := public.lock_own_game(game);
    filled int;
  begin
    if target.started_at is not null then
      return;
    end if;
    if target.ends_on is not null and target.ends_on < public.berlin_today() then
      raise exception 'ends_on_passed' using errcode = 'check_violation';
    end if;
    select count(*) into filled from public.tasks t
      where t.game_id = game and t.row_index is not null and (target.size < 6 or t.keyword is not null);
    if filled < target.size * target.size - (case when target.free_cell then 1 else 0 end) then
      raise exception 'cells_missing' using errcode = 'check_violation';
    end if;
    update public.games g set started_at = now() where g.id = game;
  end
  $$;

-- Die Zeile des eigenen Bretts zu einer Aufgabe, nachdem geprüft ist, dass sich dort gerade abhaken lässt (V15–V18).
-- Sperrt die Zeile, damit zwei Geräte nacheinander zählen (G6).
create function public.own_open_cell(task uuid) returns public.board_cells
  language plpgsql volatile set search_path = '' as $$
  declare
    cell public.board_cells;
    target public.games;
    proof text[];
  begin
    select t.proof_types into proof from public.tasks t where t.id = task;
    select g.* into target from public.games g join public.tasks t on t.game_id = g.id where t.id = task;
    if target.id is null or not exists (
      select 1 from public.players p where p.game_id = target.id and p.user_id = (select auth.uid())
    ) then
      raise exception 'not_allowed' using errcode = 'insufficient_privilege';
    end if;
    if target.started_at is null then
      raise exception 'game_not_started' using errcode = 'check_violation';
    end if;
    if public.game_has_ended(target) then
      raise exception 'game_ended' using errcode = 'check_violation';
    end if;
    -- Felder mit Foto, Video oder Bestätigung kommen mit #8 bis #10 (#50 für mehrere erlaubte Nachweise).
    if proof is distinct from array['none'] then
      raise exception 'proof_required' using errcode = 'check_violation';
    end if;
    select * into cell from public.board_cells b
      where b.game_id = target.id and b.user_id = (select auth.uid()) and b.task_id = task for update;
    if cell.task_id is null then
      raise exception 'not_allowed' using errcode = 'insufficient_privilege';
    end if;
    return cell;
  end
  $$;

-- „Erledigt“ (S4, G6): Ein zweites Abhaken ändert nichts, der erste Zeitpunkt bleibt. Liefert den Zeitpunkt.
create function public.check_cell(task uuid) returns timestamptz
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    cell public.board_cells := public.own_open_cell(task);
    result timestamptz;
  begin
    update public.board_cells b set checked_at = coalesce(b.checked_at, now())
      where b.game_id = cell.game_id and b.user_id = cell.user_id and b.task_id = cell.task_id
      returning b.checked_at into result;
    return result;
  end
  $$;

-- „Doch nicht erledigt“ (S5): Ein schon offenes Feld bleibt offen.
create function public.uncheck_cell(task uuid) returns void
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    cell public.board_cells := public.own_open_cell(task);
  begin
    update public.board_cells b set checked_at = null
      where b.game_id = cell.game_id and b.user_id = cell.user_id and b.task_id = cell.task_id;
  end
  $$;

revoke all on function public.deal_board(public.games, uuid), public.deal_boards_on_start(),
  public.deal_board_on_join(), public.own_open_cell(uuid) from public, anon, authenticated;
revoke all on function public.start_game(uuid), public.check_cell(uuid), public.uncheck_cell(uuid) from public, anon;
grant execute on function public.start_game(uuid), public.check_cell(uuid), public.uncheck_cell(uuid) to authenticated;

alter table public.board_cells enable row level security;

-- S7, V18: Mitspieler sehen alle Bretter ihres Spiels samt Haken; Fremde und Entfernte nichts.
create policy "Mitspieler sehen die Bretter ihres Spiels" on public.board_cells
  for select to authenticated using ((select public.is_player(game_id)));

-- Ändern nur über die Funktionen oben; was nicht ausdrücklich erlaubt ist, ist verboten (V16, V19).
revoke all on public.board_cells from anon, authenticated;
grant select on public.board_cells to authenticated;
-- Für Verwaltung und Tests; dieser Schlüssel steht nie in der App (docs/betrieb.md, „Zugangsschlüssel“).
grant select, insert, update, delete on public.board_cells to service_role;

-- G11: Aufgaben unter „Nicht mehr auf dem Brett“ sieht nach dem Start niemand mehr, vorher nur der Ersteller (die App
-- zeigt die Liste nur ihm). Sonst unverändert aus 20261205150000_tasks.sql.
drop policy "Ersteller und Mitspieler sehen die Aufgaben" on public.tasks;
create policy "Ersteller und Mitspieler sehen die Aufgaben" on public.tasks
  for select to authenticated using (exists (
    select 1 from public.games g where g.id = game_id and (
      (g.creator_id = (select auth.uid()) and g.started_at is null)
      or (row_index is not null
          and (g.creator_id = (select auth.uid()) or g.started_at is not null or g.tasks_visible_before_start)))));
