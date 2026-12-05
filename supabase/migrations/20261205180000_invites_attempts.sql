-- Befunde 5 und 9 der unabhängigen Prüfung zu Issue #36. Eigene Migration, weil 20261205170000_invites.sql schon in der
-- Testdatenbank ist; sonst unverändert von dort.

-- Befund 9: Gleichzeitig abgeschickte Codes desselben Kontos sahen die noch nicht gespeicherten Fehlversuche der anderen
-- nicht und kamen so über 10 hinaus. Eine Sperre je Konto bis zum Ende der Anfrage lässt sie nacheinander zählen.
create or replace function public.invite_attempts_exceeded() returns boolean
  language plpgsql volatile security definer set search_path = '' as $$
  begin
    perform pg_advisory_xact_lock(hashtextextended('invite_attempts:' || (select auth.uid())::text, 0));
    delete from public.invite_attempts where attempted_at < now() - interval '15 minutes';
    return (select count(*) >= 10 from public.invite_attempts where user_id = (select auth.uid()));
  end
  $$;

revoke all on function public.invite_attempts_exceeded() from public, anon, authenticated;

-- Befund 5: Wer schon mitspielt, landet mit dem Code seines Spiels direkt darin (E7), auch während der Sperre. Das verrät
-- nichts zum Raten, denn das eigene Spiel kennt man schon. Alles andere prüft weiter erst die Sperre.
create or replace function public.find_invite(invite_code text, lock boolean, out status text, out game public.games)
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    found_id uuid;
  begin
    select i.game_id into found_id from public.game_invites i where i.code = upper(btrim(invite_code));
    if found_id is not null
       and exists (select 1 from public.players p where p.game_id = found_id and p.user_id = (select auth.uid())) then
      select * into game from public.games g where g.id = found_id;
      status := 'member';
      return;
    end if;
    if public.invite_attempts_exceeded() then
      status := 'too_many_attempts';
      return;
    end if;
    if found_id is null then
      insert into public.invite_attempts (user_id) values ((select auth.uid()));
      status := 'invalid';
      return;
    end if;
    if lock then
      select * into game from public.games g where g.id = found_id for update;
    else
      select * into game from public.games g where g.id = found_id;
    end if;
    -- Kam zwischen Suche und Sperre ein zweiter Tipp derselben Person durch, ist sie jetzt dabei (G1).
    if exists (select 1 from public.players p where p.game_id = game.id and p.user_id = (select auth.uid())) then
      status := 'member';
    elsif game.started_at is not null and game.ends_on is not null and game.ends_on < public.berlin_today() then
      status := 'ended';
    elsif (select count(*) from public.players p where p.game_id = game.id) >= 30 then
      status := 'full';
    else
      status := 'ok';
    end if;
  end
  $$;

revoke all on function public.find_invite(text, boolean) from public, anon, authenticated;
