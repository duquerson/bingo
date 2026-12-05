-- Befund 1 der unabhängigen Prüfung zu Issue #33: Nach dem Start darf das Stichwort, wie die Aufgabe, nicht leer werden
-- (Akzeptanzkriterium „nur noch Text und Stichwort änderbar, nicht leer“; ohne Stichwort fehlte es bei 6×6 und 7×7
-- auf dem Brett, SPL-06). Eigene Migration, weil 20261205150000_tasks.sql schon in der Testdatenbank ist; sonst
-- unverändert von dort.
create or replace function public.check_task_change() returns trigger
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
                             (old.row_index, old.column_index, old.proof_types)
         or (old.keyword is not null and new.keyword is null) then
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
