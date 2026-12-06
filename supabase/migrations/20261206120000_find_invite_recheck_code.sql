-- Befund B1 der unabhängigen Prüfung zu Issue #37: Wer genau während „Link erneuern“ mit dem alten Code beitrat, kam
-- noch hinein, weil der Code nur vor dem Sperren des Spiels geprüft wurde (V10). Jetzt wird er danach noch einmal
-- geprüft. Eigene Migration, weil 20261205190000_manage_players.sql schon in der Testdatenbank ist; sonst unverändert
-- von dort.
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
    if found_id is not null
       and exists (select 1 from public.removed_players r where r.game_id = found_id and r.user_id = (select auth.uid())) then
      status := 'removed';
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
    -- Kam zwischen Suche und Sperre ein zweiter Tipp derselben Person durch, ist sie jetzt dabei (G1); hat der
    -- Ersteller in der Zwischenzeit den Link erneuert, gilt der alte Code nicht mehr (B1); hat er sie entfernt, bleibt
    -- sie draußen (G4).
    if exists (select 1 from public.players p where p.game_id = game.id and p.user_id = (select auth.uid())) then
      status := 'member';
    elsif not exists (select 1 from public.game_invites i where i.game_id = game.id and i.code = upper(btrim(invite_code))) then
      status := 'invalid';
    elsif exists (select 1 from public.removed_players r where r.game_id = game.id and r.user_id = (select auth.uid())) then
      status := 'removed';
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
