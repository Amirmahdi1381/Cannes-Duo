begin;

create table public.duo_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (length(btrim(display_name)) between 1 and 36)
);
create table public.duo_pairs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.duo_profiles on delete cascade,
  partner_id uuid unique references public.duo_profiles on delete cascade,
  invite_code uuid unique default gen_random_uuid(),
  check (owner_id <> partner_id),
  check ((partner_id is null) = (invite_code is not null))
);
create table public.duo_films (id text primary key);
-- Stable IDs in recovered catalog order, including both archive-only films.
insert into public.duo_films (id) values
  ('wild-at-heart-1990'),
  ('cyrano-de-bergerac-1990'),
  ('ju-dou-1990'),
  ('the-sting-of-death-1990'),
  ('hidden-agenda-1990'),
  ('dreams-1990'),
  ('barton-fink-1991'),
  ('the-double-life-of-v-ronique-1991'),
  ('la-belle-noiseuse-1991'),
  ('europa-1991'),
  ('jungle-fever-1991'),
  ('the-best-intentions-1992'),
  ('the-player-1992'),
  ('howards-end-1992'),
  ('the-long-day-closes-1992'),
  ('the-piano-1993'),
  ('farewell-my-concubine-1993'),
  ('naked-1993'),
  ('much-ado-about-nothing-1993'),
  ('pulp-fiction-1994'),
  ('to-live-1994'),
  ('three-colours-red-1994'),
  ('burnt-by-the-sun-1994'),
  ('queen-margot-1994'),
  ('exotica-1994'),
  ('underground-1995'),
  ('la-haine-1995'),
  ('dead-man-1995'),
  ('ed-wood-1995'),
  ('the-city-of-lost-children-1995'),
  ('secrets-lies-1996'),
  ('fargo-1996'),
  ('breaking-the-waves-1996'),
  ('crash-1996'),
  ('trainspotting-1996'),
  ('the-eel-1997'),
  ('taste-of-cherry-1997'),
  ('happy-together-1997'),
  ('the-sweet-hereafter-1997'),
  ('l-a-confidential-1997'),
  ('the-ice-storm-1997'),
  ('funny-games-1997'),
  ('eternity-and-a-day-1998'),
  ('life-is-beautiful-1998'),
  ('the-celebration-1998'),
  ('the-dreamlife-of-angels-1998'),
  ('happiness-1998'),
  ('rosetta-1999'),
  ('all-about-my-mother-1999'),
  ('the-straight-story-1999'),
  ('ghost-dog-the-way-of-the-samurai-1999'),
  ('humanity-1999'),
  ('dancer-in-the-dark-2000'),
  ('in-the-mood-for-love-2000'),
  ('yi-yi-2000'),
  ('amores-perros-2000'),
  ('o-brother-where-art-thou-2000'),
  ('code-unknown-2000'),
  ('the-son-s-room-2001'),
  ('mulholland-drive-2001'),
  ('the-piano-teacher-2001'),
  ('the-man-who-wasn-t-there-2001'),
  ('millennium-mambo-2001'),
  ('the-pianist-2002'),
  ('the-man-without-a-past-2002'),
  ('punch-drunk-love-2002'),
  ('the-son-2002'),
  ('irr-versible-2002'),
  ('elephant-2003'),
  ('dogville-2003'),
  ('mystic-river-2003'),
  ('uzak-2003'),
  ('the-barbarian-invasions-2003'),
  ('swimming-pool-2003'),
  ('fahrenheit-9-11-2004'),
  ('oldboy-2004'),
  ('2046-2004'),
  ('nobody-knows-2004'),
  ('tropical-malady-2004'),
  ('the-child-2005'),
  ('cach-2005'),
  ('a-history-of-violence-2005'),
  ('broken-flowers-2005'),
  ('sin-city-2005'),
  ('the-wind-that-shakes-the-barley-2006'),
  ('babel-2006'),
  ('volver-2006'),
  ('pan-s-labyrinth-2006'),
  ('red-road-2006'),
  ('4-months-3-weeks-and-2-days-2007'),
  ('no-country-for-old-men-2007'),
  ('zodiac-2007'),
  ('the-diving-bell-and-the-butterfly-2007'),
  ('persepolis-2007'),
  ('silent-light-2007'),
  ('the-class-2008'),
  ('gomorrah-2008'),
  ('waltz-with-bashir-2008'),
  ('hunger-2008'),
  ('synecdoche-new-york-2008'),
  ('the-white-ribbon-2009'),
  ('a-prophet-2009'),
  ('inglourious-basterds-2009'),
  ('fish-tank-2009'),
  ('thirst-2009'),
  ('uncle-boonmee-who-can-recall-his-past-lives-2010'),
  ('poetry-2010'),
  ('certified-copy-2010'),
  ('of-gods-and-men-2010'),
  ('biutiful-2010'),
  ('the-tree-of-life-2011'),
  ('drive-2011'),
  ('melancholia-2011'),
  ('the-kid-with-a-bike-2011'),
  ('we-need-to-talk-about-kevin-2011'),
  ('amour-2012'),
  ('the-hunt-2012'),
  ('holy-motors-2012'),
  ('rust-and-bone-2012'),
  ('beyond-the-hills-2012'),
  ('blue-is-the-warmest-colour-2013'),
  ('inside-llewyn-davis-2013'),
  ('the-past-2013'),
  ('nebraska-2013'),
  ('the-great-beauty-2013'),
  ('like-father-like-son-2013'),
  ('winter-sleep-2014'),
  ('leviathan-2014'),
  ('mommy-2014'),
  ('two-days-one-night-2014'),
  ('foxcatcher-2014'),
  ('dheepan-2015'),
  ('son-of-saul-2015'),
  ('carol-2015'),
  ('the-lobster-2015'),
  ('the-assassin-2015'),
  ('i-daniel-blake-2016'),
  ('the-salesman-2016'),
  ('toni-erdmann-2016'),
  ('the-handmaiden-2016'),
  ('paterson-2016'),
  ('the-square-2017'),
  ('120-bpm-2017'),
  ('loveless-2017'),
  ('the-killing-of-a-sacred-deer-2017'),
  ('good-time-2017'),
  ('the-beguiled-2017'),
  ('you-were-never-really-here-2017'),
  ('shoplifters-2018'),
  ('burning-2018'),
  ('cold-war-2018'),
  ('blackkklansman-2018'),
  ('capernaum-2018'),
  ('parasite-2019'),
  ('portrait-of-a-lady-on-fire-2019'),
  ('pain-and-glory-2019'),
  ('once-upon-a-time-in-hollywood-2019'),
  ('a-hidden-life-2019'),
  ('les-mis-rables-2019'),
  ('titane-2021'),
  ('drive-my-car-2021'),
  ('the-worst-person-in-the-world-2021'),
  ('a-hero-2021'),
  ('the-french-dispatch-2021'),
  ('triangle-of-sadness-2022'),
  ('decision-to-leave-2022'),
  ('close-2022'),
  ('eo-2022'),
  ('broker-2022'),
  ('anatomy-of-a-fall-2023'),
  ('the-zone-of-interest-2023'),
  ('perfect-days-2023'),
  ('fallen-leaves-2023'),
  ('may-december-2023'),
  ('anora-2024'),
  ('all-we-imagine-as-light-2024'),
  ('the-substance-2024'),
  ('the-seed-of-the-sacred-fig-2024'),
  ('emilia-p-rez-2024'),
  ('grand-tour-2024'),
  ('kinds-of-kindness-2024'),
  ('it-was-just-an-accident-2025'),
  ('sentimental-value-2025'),
  ('the-secret-agent-2025'),
  ('sir-t-2025'),
  ('sound-of-falling-2025'),
  ('resurrection-2025'),
  ('pillion-2025'),
  ('die-my-love-2025'),
  ('the-little-sister-2025'),
  ('fjord-2026'),
  ('minotaur-2026'),
  ('la-bola-negra-2026'),
  ('fatherland-2026'),
  ('all-of-a-sudden-2026'),
  ('the-dreamed-adventure-2026'),
  ('coward-2026');

create table public.duo_watches (
  user_id uuid not null references public.duo_profiles on delete cascade,
  film_id text not null references public.duo_films,
  watched boolean not null,
  revision bigint not null check (revision > 0),
  operation_id uuid not null,
  primary key (user_id, film_id)
);
alter table public.duo_profiles enable row level security;
alter table public.duo_pairs enable row level security;
alter table public.duo_films enable row level security;
alter table public.duo_watches enable row level security;
revoke all on public.duo_profiles, public.duo_pairs, public.duo_films, public.duo_watches from public, anon, authenticated;
grant select on public.duo_profiles, public.duo_pairs, public.duo_films, public.duo_watches to authenticated;
create policy catalog_read on public.duo_films for select to authenticated using (true);
create policy members_read on public.duo_pairs for select to authenticated
  using ((select auth.uid()) in (owner_id, partner_id));
create policy profiles_read on public.duo_profiles for select to authenticated using (
  user_id = (select auth.uid()) or exists (
    select 1 from public.duo_pairs p where duo_profiles.user_id in (p.owner_id, p.partner_id)
  )
);
create policy watches_read on public.duo_watches for select to authenticated using (
  user_id = (select auth.uid()) or exists (
    select 1 from public.duo_pairs p where duo_watches.user_id in (p.owner_id, p.partner_id)
  )
);

-- Auth owns the recovery email and password hash. Profiles contain public club fields only.
create function public.duo_new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.duo_profiles (user_id, username, display_name)
  values (new.id, lower(btrim(new.raw_user_meta_data->>'username')),
          btrim(new.raw_user_meta_data->>'display_name'));
  return new;
end $$;
create trigger duo_profile_after_signup after insert on auth.users
  for each row execute function public.duo_new_profile();

-- Only the server-side username-login function may resolve a private login address.
create function public.duo_login_email(p_username text) returns text
language sql stable security definer set search_path = '' as $$
  select u.email::text from public.duo_profiles p join auth.users u on u.id = p.user_id
  where p.username = p_username
$$;
revoke all on function public.duo_login_email(text), public.duo_new_profile() from public, anon, authenticated;
grant execute on function public.duo_login_email(text) to service_role;

-- Lock the caller's profile before checking either membership column. This also
-- serializes a concurrent create and join for the same person.
create function public.duo_pair(p_owner uuid, p_action text, p_code uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or p_owner is distinct from caller then raise exception 'account mismatch'; end if;
  perform 1 from public.duo_profiles where user_id = caller for update;
  if not found then raise exception 'profile unavailable'; end if;
  if p_action = 'leave' then
    delete from public.duo_pairs where caller in (owner_id, partner_id);
    return;
  end if;
  if exists (select 1 from public.duo_pairs where caller in (owner_id, partner_id)) then
    raise exception 'already paired';
  end if;
  if p_action = 'create' then
    insert into public.duo_pairs (owner_id) values (caller);
  elsif p_action = 'join' then
    update public.duo_pairs set partner_id = caller, invite_code = null
      where invite_code = p_code and partner_id is null and owner_id <> caller;
    if not found then raise exception 'invite unavailable'; end if;
  else
    raise exception 'invalid action';
  end if;
end $$;

-- Compare-and-set per account and film. A removal keeps its revision as a
-- tombstone. Stale writes and retries cannot resurrect a newer decision.
create function public.duo_apply(p_owner uuid, p_changes jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  item record;
begin
  if caller is null or p_owner is distinct from caller then raise exception 'account mismatch'; end if;
  if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) > 197 then
    raise exception 'invalid batch';
  end if;
  for item in select * from jsonb_to_recordset(p_changes)
    as x(film_id text, watched boolean, base bigint, operation_id uuid) order by film_id
  loop
    if item.base is null or item.base < 0 or item.watched is null or item.operation_id is null then
      raise exception 'invalid change';
    end if;
    if item.base = 0 then
      insert into public.duo_watches values (caller, item.film_id, item.watched, 1, item.operation_id)
        on conflict (user_id, film_id) do nothing;
    else
      update public.duo_watches set watched = item.watched, revision = revision + 1,
          operation_id = item.operation_id
        where user_id = caller and film_id = item.film_id and revision = item.base;
    end if;
  end loop;
end $$;

-- One MVCC snapshot. Invoker rights ensure every read goes through RLS.
create function public.duo_snapshot(p_owner uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'profile', to_jsonb(me),
    'pair', (select to_jsonb(p) from public.duo_pairs p),
    'partner', (select to_jsonb(p) from public.duo_profiles p where p.user_id <> me.user_id),
    'watches', coalesce((select jsonb_agg(to_jsonb(w)) from public.duo_watches w), '[]'::jsonb)
  ) from public.duo_profiles me where me.user_id = auth.uid() and me.user_id = p_owner
$$;
revoke all on function public.duo_pair(uuid,text,uuid), public.duo_apply(uuid,jsonb),
  public.duo_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.duo_pair(uuid,text,uuid), public.duo_apply(uuid,jsonb),
  public.duo_snapshot(uuid) to authenticated;
commit;
