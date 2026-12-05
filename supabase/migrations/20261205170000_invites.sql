-- Einladen und Beitreten per Link oder Code (Issue #36, EIN-01). Rechte prüft die Datenbank selbst (CONTRIBUTING.md,
-- Abschnitt 4): Den Code liest nur der Ersteller; wer ihn kennt und angemeldet ist, sieht die Einladung und tritt mit
-- „Beitreten“ bei. Ohne Anmeldung gibt es nichts, und Codes lassen sich nicht in großer Zahl durchprobieren.

-- Ein Code je Spiel. Eigene Tabelle statt einer Spalte in games, weil Mitspieler ihr Spiel lesen, den Code aber nicht
-- (Issue: „Der Ersteller teilt“); Erneuern (#37) ändert nur diese Zeile. Ein gelöschtes Spiel nimmt seinen Code mit,
-- danach gilt die Einladung nicht mehr (Szenario V6).
create table public.game_invites (
  game_id uuid primary key references public.games (id) on delete cascade,
  code text not null unique,
  -- 6 Zeichen ohne leicht verwechselbare (0/O, 1/I); 32 Zeichen ergeben gut eine Milliarde Codes.
  constraint code_format check (code ~ '^[A-HJ-NP-Z2-9]{6}$')
);

-- Ein zufälliger, noch nicht vergebener Code. Zufall aus pgcrypto statt random(), weil random() sich vorhersagen lässt.
create function public.new_invite_code() returns text
  language plpgsql volatile set search_path = '' as $$
  declare
    alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    candidate text;
    bytes bytea;
  begin
    loop
      bytes := extensions.gen_random_bytes(6);
      candidate := '';
      for index in 0..5 loop
        -- 256 ist ein Vielfaches von 32, deshalb ist jedes Zeichen gleich wahrscheinlich.
        candidate := candidate || substr(alphabet, get_byte(bytes, index) % 32 + 1, 1);
      end loop;
      exit when not exists (select 1 from public.game_invites where code = candidate);
    end loop;
    return candidate;
  end
  $$;

revoke all on function public.new_invite_code() from public, anon, authenticated;

-- Jedes neue Spiel bekommt sofort seinen Code. „security definer“, weil niemand sonst Codes eintragen darf.
create function public.add_game_invite() returns trigger
  language plpgsql security definer set search_path = '' as $$
  begin
    insert into public.game_invites (game_id, code) values (new.id, public.new_invite_code());
    return new;
  end
  $$;

create trigger games_add_invite after insert on public.games
  for each row execute function public.add_game_invite();

-- Spiele, die es schon gibt, bekommen ihren Code jetzt.
insert into public.game_invites (game_id, code) select id, public.new_invite_code() from public.games;

-- Fehlversuche mit einem unbekannten Code, je Konto. Nur so lange gespeichert, wie sie für die Sperre zählen
-- (check_invite_attempts); niemand liest sie über die Schnittstelle.
create table public.invite_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index invite_attempts_user on public.invite_attempts (user_id, attempted_at);

alter table public.game_invites enable row level security;
alter table public.invite_attempts enable row level security;

create policy "Nur der Ersteller liest den Code" on public.game_invites
  for select to authenticated using (exists (
    select 1 from public.games g where g.id = game_id and g.creator_id = (select auth.uid())));

-- invite_attempts hat bewusst keine Zugriffsregel: Was nicht ausdrücklich erlaubt ist, ist verboten.
revoke all on public.game_invites, public.invite_attempts from anon, authenticated;
grant select on public.game_invites to authenticated;
-- Für Verwaltung und Tests; dieser Schlüssel steht nie in der App (docs/betrieb.md, „Zugangsschlüssel“).
grant select, insert, update, delete on public.game_invites, public.invite_attempts to service_role;

-- Höchstens 10 Fehlversuche je Konto in 15 Minuten (Issue: „Codes lassen sich nicht in großer Zahl durchprobieren“).
-- Bei gut einer Milliarde Codes braucht Raten so Jahrzehnte je Konto, und jedes Konto braucht eine eigene Mail-Adresse.
-- Ob die Sperre gerade greift; dabei fallen alte Fehlversuche aller Konten weg.
create function public.invite_attempts_exceeded() returns boolean
  language sql volatile security definer set search_path = '' as $$
    delete from public.invite_attempts where attempted_at < now() - interval '15 minutes';
    select count(*) >= 10 from public.invite_attempts where user_id = (select auth.uid());
  $$;

revoke all on function public.invite_attempts_exceeded() from public, anon, authenticated;

-- Sucht das Spiel zu einem Code (Groß-/Kleinschreibung egal) und sagt, ob man beitreten kann. `status` ist einer von:
-- ok, member (schon dabei), invalid, ended, full, too_many_attempts. Ein unbekannter Code zählt als Fehlversuch.
-- Mit `lock` wird das Spiel bis zum Ende der Transaktion gesperrt, damit zwei gleichzeitige Beitritte nacheinander
-- zählen (Szenario G2).
create function public.find_invite(invite_code text, lock boolean, out status text, out game public.games)
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    found_id uuid;
  begin
    if public.invite_attempts_exceeded() then
      status := 'too_many_attempts';
      return;
    end if;
    select i.game_id into found_id from public.game_invites i where i.code = upper(btrim(invite_code));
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

-- Einladungsseite (Szenarien E2, E6, E7): Titel, Größe, Enddatum und Name des Erstellers nur, wenn man beitreten kann;
-- sonst nur der Zustand. Wer schon dabei ist, bekommt die Kennung des Spiels, um direkt hineinzugehen.
create function public.invite_preview(invite_code text) returns jsonb
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    result record;
    own_name text;
  begin
    select * into result from public.find_invite(invite_code, false);
    if result.status = 'member' then
      return jsonb_build_object('status', 'member', 'game_id', (result.game).id);
    end if;
    if result.status <> 'ok' then
      return jsonb_build_object('status', result.status);
    end if;
    select display_name into own_name from public.profiles where id = (select auth.uid());
    return jsonb_build_object(
      'status', 'ok',
      'game_id', (result.game).id,
      'title', (result.game).title,
      'size', (result.game).size,
      'ends_on', (result.game).ends_on,
      'creator_name', (select display_name from public.profiles where id = (result.game).creator_id),
      -- Gleicher Name ohne Rücksicht auf Groß-/Kleinschreibung, weil „ben“ und „Ben“ im Spiel gleich aussehen.
      'name_taken', exists (
        select 1 from public.players p join public.profiles pr on pr.id = p.user_id
        where p.game_id = (result.game).id and lower(pr.display_name) = lower(own_name))
    );
  end
  $$;

-- Beitreten (Szenarien E2, E4, E5, G1, G2): trägt die angemeldete Person als Mitspieler ein. `status` ist „joined“,
-- „member“ (war schon dabei) oder wie bei invite_preview der Grund, warum es nicht geht.
create function public.join_game(invite_code text) returns jsonb
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    result record;
  begin
    select * into result from public.find_invite(invite_code, true);
    if result.status = 'member' then
      return jsonb_build_object('status', 'member', 'game_id', (result.game).id);
    end if;
    if result.status <> 'ok' then
      return jsonb_build_object('status', result.status);
    end if;
    insert into public.players (game_id, user_id) values ((result.game).id, (select auth.uid()))
      on conflict do nothing;
    -- Kam ein zweiter Tipp derselben Person schneller an, ist sie schon eingetragen (G1).
    return jsonb_build_object('status', case when found then 'joined' else 'member' end, 'game_id', (result.game).id);
  end
  $$;

revoke all on function public.invite_preview(text), public.join_game(text) from public, anon;
grant execute on function public.invite_preview(text), public.join_game(text) to authenticated;
