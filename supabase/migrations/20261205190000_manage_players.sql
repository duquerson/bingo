-- Mitspieler verwalten: entfernen, wieder zulassen, austreten, Link erneuern (Issue #37, EIN-02). Rechte prüft die
-- Datenbank selbst (CONTRIBUTING.md, Abschnitt 4): Nur der Ersteller entfernt, lässt wieder zu und erneuert den Link;
-- Entfernte sehen nichts mehr vom Spiel; Mail-Adressen stehen weiter nur in auth.users und sieht niemand sonst.

-- Wer aus einem Spiel entfernt wurde, bis der Ersteller ihn wieder zulässt. Nur so lange gespeichert, wie es die Sperre
-- gegen das erneute Beitreten braucht (V7); ein gelöschtes Spiel oder Konto nimmt den Eintrag mit.
create table public.removed_players (
  game_id uuid not null references public.games (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  removed_at timestamptz not null default now(),
  primary key (game_id, user_id)
);

create index removed_players_user_id on public.removed_players (user_id);

alter table public.removed_players enable row level security;

-- Die Abfrage auf games unterliegt deren eigener Zugriffsregel; Mitspieler und Entfernte sehen die Liste nicht.
create policy "Nur der Ersteller sieht, wer entfernt ist" on public.removed_players
  for select to authenticated using (exists (
    select 1 from public.games g where g.id = game_id and g.creator_id = (select auth.uid())));

-- Eintragen und Löschen nur über die Funktionen unten; was nicht ausdrücklich erlaubt ist, ist verboten.
revoke all on public.removed_players from anon, authenticated;
grant select on public.removed_players to authenticated;
-- Für Verwaltung und Tests; dieser Schlüssel steht nie in der App (docs/betrieb.md, „Zugangsschlüssel“).
grant select, insert, update, delete on public.removed_players to service_role;

-- Ob die angemeldete Person den Anzeigenamen dieser Person sehen darf: Mitspieler eines gemeinsamen Spiels (M1), und
-- der Ersteller die Namen derer, die er aus seinem Spiel entfernt hat (Liste „Entfernt“). „security definer“, weil die
-- Zugriffsregel von players sonst die eigenen Zeilen der anderen nicht zeigte.
create function public.sees_name_of(person uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
    select exists (
      select 1 from public.players me join public.players other on other.game_id = me.game_id
      where me.user_id = (select auth.uid()) and other.user_id = person
    ) or exists (
      select 1 from public.removed_players r join public.games g on g.id = r.game_id
      where g.creator_id = (select auth.uid()) and r.user_id = person
    )
  $$;

revoke all on function public.sees_name_of(uuid) from public, anon;
grant execute on function public.sees_name_of(uuid) to authenticated;

create policy "Mitspieler sehen die Namen ihrer Mitspieler" on public.profiles
  for select to authenticated using (public.sees_name_of(id));

-- Mitspieler eines Spiels mit Anzeigenamen, beim Ersteller dazu die Entfernten (`removed`), in der Reihenfolge des
-- Beitretens bzw. Entfernens. Läuft mit den Rechten der aufrufenden Person: Wer das Spiel nicht sieht, bekommt nichts.
create function public.list_players(game uuid) returns table (user_id uuid, display_name text, removed boolean)
  language sql stable security invoker set search_path = '' as $$
    select listed.user_id, listed.display_name, listed.removed from (
      select p.user_id, pr.display_name, false as removed, p.joined_at as since
        from public.players p left join public.profiles pr on pr.id = p.user_id where p.game_id = game
      union all
      select r.user_id, pr.display_name, true, r.removed_at
        from public.removed_players r left join public.profiles pr on pr.id = r.user_id where r.game_id = game
    ) as listed order by listed.removed, listed.since
  $$;

-- Beendet ist ein gestartetes Spiel ab dem Tag nach dem Enddatum (docs/entscheidungen.md, 2026-12-05, #32, Nr. 3).
create function public.game_has_ended(target public.games) returns boolean
  language sql stable set search_path = '' as $$
    select target.started_at is not null and target.ends_on is not null and target.ends_on < public.berlin_today()
  $$;

-- Sperrt das Spiel bis zum Ende der Transaktion und prüft, dass es die angemeldete Person leitet. Die Sperre lässt
-- Entfernen, Austreten und Beitreten (join_game sperrt dieselbe Zeile) nacheinander laufen (G4).
create function public.lock_own_game(game uuid) returns public.games
  language plpgsql volatile set search_path = '' as $$
  declare
    target public.games;
  begin
    select * into target from public.games g where g.id = game for update;
    if target.id is null or target.creator_id is distinct from (select auth.uid()) then
      raise exception 'not_allowed' using errcode = 'insufficient_privilege';
    end if;
    return target;
  end
  $$;

-- Entfernen (M2, V9, V12): löscht die Mitgliedschaft und setzt die Person auf „Entfernt“. Alles, was ein Mitspieler im
-- Spiel hat (Brett, Haken, Beweise; ab #6 bis #10), hängt an seiner Zeile in players und geht mit ihr weg
-- (docs/entscheidungen.md, 2026-12-05, „Mitspieler verwalten (#37)“). Wer schon entfernt ist, bleibt es ohne Fehler
-- (Doppeltipp, zwei Geräte); wer gar nicht mitspielt, kommt nicht auf die Liste, sonst sähe der Ersteller fremde Namen.
create function public.remove_player(game uuid, player uuid) returns void
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    target public.games := public.lock_own_game(game);
  begin
    if player = target.creator_id then
      raise exception 'creator_stays' using errcode = 'check_violation';
    end if;
    if public.game_has_ended(target) then
      raise exception 'game_ended' using errcode = 'check_violation';
    end if;
    delete from public.players p where p.game_id = game and p.user_id = player;
    if found then
      insert into public.removed_players (game_id, user_id) values (game, player);
    elsif not exists (select 1 from public.removed_players r where r.game_id = game and r.user_id = player) then
      raise exception 'not_a_player' using errcode = 'check_violation';
    end if;
  end
  $$;

-- Wieder zulassen (M4): Die Person darf danach mit Link oder Code neu beitreten; Mitspieler wird sie erst damit.
create function public.readmit_player(game uuid, player uuid) returns void
  language plpgsql volatile security definer set search_path = '' as $$
  begin
    perform public.lock_own_game(game);
    delete from public.removed_players r where r.game_id = game and r.user_id = player;
  end
  $$;

-- Austreten (M5, V9, V12): Mitspieler außer dem Ersteller, bis zum Spielende. Danach geht Beitreten wie für alle.
create function public.leave_game(game uuid) returns void
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    target public.games;
  begin
    select * into target from public.games g where g.id = game for update;
    if target.id is null
       or not exists (select 1 from public.players p where p.game_id = game and p.user_id = (select auth.uid())) then
      raise exception 'not_allowed' using errcode = 'insufficient_privilege';
    end if;
    if target.creator_id = (select auth.uid()) then
      raise exception 'creator_stays' using errcode = 'check_violation';
    end if;
    if public.game_has_ended(target) then
      raise exception 'game_ended' using errcode = 'check_violation';
    end if;
    delete from public.players p where p.game_id = game and p.user_id = (select auth.uid());
  end
  $$;

-- Link erneuern (M6, V10): neuer Code, der alte gilt sofort nicht mehr; Link und Code sind dasselbe
-- (docs/entscheidungen.md, 2026-12-05, #36, Nr. 1). Wer dabei ist, bleibt dabei.
create function public.renew_invite(game uuid) returns text
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    renewed text;
  begin
    perform public.lock_own_game(game);
    update public.game_invites i set code = public.new_invite_code() where i.game_id = game returning i.code into renewed;
    return renewed;
  end
  $$;

revoke all on function public.game_has_ended(public.games), public.lock_own_game(uuid) from public, anon, authenticated;
revoke all on function public.list_players(uuid), public.remove_player(uuid, uuid), public.readmit_player(uuid, uuid),
  public.leave_game(uuid), public.renew_invite(uuid) from public, anon;
grant execute on function public.list_players(uuid), public.remove_player(uuid, uuid), public.readmit_player(uuid, uuid),
  public.leave_game(uuid), public.renew_invite(uuid) to authenticated;

-- Entfernte treten nicht von selbst wieder bei (V7): neuer Zustand „removed“, ohne Angaben zum Spiel und ohne als
-- Fehlversuch zu zählen; den Code kennt die Person ja. Sonst unverändert aus 20261205180000_invites_attempts.sql.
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
    -- Ersteller sie in der Zwischenzeit entfernt, bleibt sie draußen (G4).
    if exists (select 1 from public.players p where p.game_id = game.id and p.user_id = (select auth.uid())) then
      status := 'member';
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
