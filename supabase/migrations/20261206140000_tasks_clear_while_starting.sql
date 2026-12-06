-- Feld leeren und „Spiel starten“ gleichzeitig (Issue #6, unabhängige Prüfung V-1). Die Zugriffsregel „Nur der
-- Ersteller leert Felder vor dem Start“ prüft den Stand vom Beginn der Anfrage. Leert Tom auf dem iPad ein Feld, während
-- der Start vom Handy noch läuft, wartet das Löschen nur auf die Aufgabe und läuft danach durch: Das Feld fehlte dann
-- auf allen Brettern. Dieser Trigger sieht nach dem Warten noch einmal nach, unter einer Sperre auf das Spiel, die
-- auch einen Start abwartet, der gerade läuft. So geht entweder erst das Leeren durch und der Start meldet das leere
-- Feld, oder erst der Start und das Leeren wird abgelehnt. Treffen sich beide genau in der Mitte, bricht die Datenbank
-- eines von beiden mit einem Fehler ab; ein halber Stand bleibt nie.
--
-- Gibt es das Spiel nicht mehr, wird es gerade selbst gelöscht (Spiel löschen, Konto löschen): Dann gehen seine
-- Aufgaben mit (docs/betrieb.md, „Konto auf Wunsch löschen“). Deshalb lehnt der Trigger nur ab, wenn das Spiel noch da
-- und gestartet ist. Mit den Rechten der Datenbank, weil Mitspieler an Spielen keine Sperre setzen dürfen.
create function public.check_task_delete() returns trigger
  language plpgsql security definer set search_path = '' as $$
  declare
    started timestamptz;
  begin
    select g.started_at into started from public.games g where g.id = old.game_id for share;
    if started is not null then
      raise exception 'game_started' using errcode = 'check_violation';
    end if;
    return old;
  end
  $$;

revoke all on function public.check_task_delete() from public, anon, authenticated;

create trigger tasks_check_delete before delete on public.tasks
  for each row execute function public.check_task_delete();
