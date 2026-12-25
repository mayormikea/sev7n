-- Run this whole file in Supabase > SQL Editor. Safe to run again.
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  gamer_tag text not null unique, email text not null,
  clan text not null default 'SΞVG', role text not null default 'User' check (role in ('User','Leader','Admin')),
  main_game text not null default 'ROS Legacy', rank text not null default 'Rookie I',
  matches int not null default 0, wins int not null default 0, kd_ratio numeric not null default 0
);
create table if not exists applications (
  id bigint generated always as identity primary key,
  gamer_tag text not null, contact text not null, game text, message text, created_at timestamptz default now()
);
create or replace function my_role() returns text language sql security definer set search_path = public as
  $$ select role from profiles where id = auth.uid() $$;
create or replace function new_profile() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, gamer_tag, main_game) values (new.id, new.email,
    coalesce(new.raw_user_meta_data->>'gamer_tag', split_part(new.email,'@',1)),
    coalesce(new.raw_user_meta_data->>'main_game', 'ROS Legacy'));
  return new;
end $$;
drop trigger if exists on_signup on auth.users;
create trigger on_signup after insert on auth.users for each row execute function new_profile();
create or replace function guard_role() returns trigger language plpgsql as $$
begin
  if new.role <> old.role and auth.uid() is not null and my_role() <> 'Admin' then
    raise exception 'Only an admin can change roles';
  end if;
  return new;
end $$;
drop trigger if exists guard_role on profiles;
create trigger guard_role before update on profiles for each row execute function guard_role();
alter table profiles enable row level security;
alter table applications enable row level security;
drop policy if exists read_profiles on profiles;
create policy read_profiles on profiles for select using (id = auth.uid() or my_role() in ('Leader','Admin'));
drop policy if exists edit_profiles on profiles;
create policy edit_profiles on profiles for update using (my_role() in ('Leader','Admin'));
drop policy if exists remove_profiles on profiles;
create policy remove_profiles on profiles for delete using (my_role() = 'Admin' and id <> auth.uid());
drop policy if exists apply on applications;
create policy apply on applications for insert with check (true);
drop policy if exists read_applications on applications;
create policy read_applications on applications for select using (my_role() in ('Leader','Admin'));
drop policy if exists remove_applications on applications;
create policy remove_applications on applications for delete using (my_role() in ('Leader','Admin'));

create table if not exists events (id bigint generated always as identity primary key, title text not null, starts_at timestamptz not null);
create table if not exists orders (id bigint generated always as identity primary key, item text not null, name text not null, contact text not null, size text, created_at timestamptz default now());
create table if not exists subscribers (email text primary key);
alter table events enable row level security;
alter table orders enable row level security;
alter table subscribers enable row level security;
drop policy if exists see_events on events;
create policy see_events on events for select using (true);
drop policy if exists staff_events on events;
create policy staff_events on events for all using (my_role() in ('Leader','Admin')) with check (my_role() in ('Leader','Admin'));
drop policy if exists place_order on orders;
create policy place_order on orders for insert with check (true);
drop policy if exists staff_orders on orders;
create policy staff_orders on orders for select using (my_role() in ('Leader','Admin'));
drop policy if exists done_orders on orders;
create policy done_orders on orders for delete using (my_role() in ('Leader','Admin'));
drop policy if exists subscribe on subscribers;
create policy subscribe on subscribers for insert with check (true);
create or replace function update_me(tag text, game text) returns void language sql security definer set search_path = public as
  $$ update profiles set gamer_tag = tag, main_game = game where id = auth.uid() and length(trim(tag)) > 0 $$;

alter table profiles add column if not exists avatar_url text;
create or replace view roster as select gamer_tag, clan, role, main_game, avatar_url from profiles;
grant select on roster to anon, authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
drop policy if exists own_avatar on storage.objects;
create policy own_avatar on storage.objects for all to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create or replace function set_avatar(url text) returns void language sql security definer set search_path = public as
  $$ update profiles set avatar_url = url where id = auth.uid() $$;


-- Give a profile to anyone who registered before this ran
insert into profiles (id, email, gamer_tag) select id, email, coalesce(raw_user_meta_data->>'gamer_tag', email) from auth.users on conflict do nothing;
-- Lock the old tables that stored plain-text passwords
alter table if exists public.users enable row level security;
alter table if exists public.registered_accounts enable row level security;
alter table if exists public.tryout_applications enable row level security;
-- Run after database.sql. Safe to run again.

-- Who may change what on a profile
create or replace function guard_role() returns trigger language plpgsql set search_path = public as $$
declare me text := my_role();
begin
  if auth.uid() is null or me = 'Admin' then return new; end if;
  if new.id <> old.id or new.role <> old.role or new.email <> old.email or new.clan <> old.clan then
    raise exception 'Only an admin can change that';
  end if;
  if old.id <> auth.uid() and (old.role = 'Admin' or new.gamer_tag <> old.gamer_tag or new.avatar_url is distinct from old.avatar_url) then
    raise exception 'Not allowed';
  end if;
  if me is distinct from 'Leader' and (new.rank <> old.rank or new.matches <> old.matches or new.wins <> old.wins or new.kd_ratio <> old.kd_ratio) then
    raise exception 'Only staff can change stats';
  end if;
  return new;
end $$;

-- A picture link must point to the member's own upload
create or replace function set_avatar(url text) returns void language sql security definer set search_path = public as $$
  update profiles set avatar_url = url where id = auth.uid()
  and starts_with(url, 'https://tlxljqhdtphpunzeyiqf.supabase.co/storage/v1/object/public/avatars/' || auth.uid()::text || '/')
  and url !~ '["''<> ]' $$;
revoke execute on function set_avatar(text), update_me(text, text) from public, anon;
grant execute on function set_avatar(text), update_me(text, text) to authenticated;

-- Size and value limits (applied to new and changed rows)
do $$
declare r record;
begin
  for r in select * from (values
    ('profiles','p_tag','char_length(gamer_tag) between 1 and 60'),
    ('profiles','p_game','main_game in (''ROS Legacy'',''Valorant'',''Mobile Legends'',''CS2'',''Call of Duty'')'),
    ('profiles','p_stats','matches >= 0 and wins >= 0 and kd_ratio >= 0 and char_length(rank) <= 30'),
    ('applications','a_size','char_length(gamer_tag) <= 60 and char_length(contact) <= 120 and char_length(coalesce(game,'''')) <= 60 and char_length(coalesce(message,'''')) <= 1000'),
    ('orders','o_size','char_length(item) <= 100 and char_length(name) <= 80 and char_length(contact) <= 120 and char_length(coalesce(size,'''')) <= 20'),
    ('events','e_size','char_length(title) between 1 and 120'),
    ('subscribers','s_mail','char_length(email) <= 254 and email like ''%_@_%._%''')
  ) as t(tbl, name, rule) loop
    execute format('alter table %I drop constraint if exists %I', r.tbl, r.name);
    execute format('alter table %I add constraint %I check (%s) not valid', r.tbl, r.name, r.rule);
  end loop;
end $$;

-- Flood limit for the public forms: 30 entries per 10 minutes per table
alter table subscribers add column if not exists created_at timestamptz default now();
create or replace function limit_flood() returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  new.created_at := now();
  execute format('select count(*) from %I where created_at > now() - interval ''10 minutes''', tg_table_name) into n;
  if n >= 30 then raise exception 'Too many requests. Try again later.'; end if;
  return new;
end $$;
drop trigger if exists flood on applications;
create trigger flood before insert on applications for each row execute function limit_flood();
drop trigger if exists flood on orders;
create trigger flood before insert on orders for each row execute function limit_flood();
drop trigger if exists flood on subscribers;
create trigger flood before insert on subscribers for each row execute function limit_flood();

-- Gmail only, one account per Gmail inbox (dots and +tags count as the same)
create or replace function gmail_key(e text) returns text language sql immutable as
  $$ select replace(split_part(split_part(lower(e),'@',1),'+',1),'.','') $$;
create or replace function gmail_only() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) !~ '@gmail\.com$' then raise exception 'Gmail addresses only'; end if;
  if exists (select 1 from auth.users where lower(email) like '%@gmail.com' and gmail_key(email) = gmail_key(new.email)) then
    raise exception 'Gmail already registered';
  end if;
  return new;
end $$;
drop trigger if exists gmail_only on auth.users;
create trigger gmail_only before insert on auth.users for each row execute function gmail_only();

-- Let members see the status of their own application
alter table applications add column if not exists user_id uuid default auth.uid();
drop policy if exists own_application on applications;
create policy own_application on applications for select using (user_id = auth.uid());

-- Official membership. Safe to run again.
-- Accounts that already exist stay members; new ones start as applicants.
alter table public.profiles add column if not exists approved boolean not null default true;
alter table public.profiles alter column approved set default false;

-- An application can only be filed under your own account
drop policy if exists apply on public.applications;
create policy apply on public.applications for insert with check (user_id is not distinct from auth.uid());

-- Public roster shows official members only, read-only
create or replace view public.roster as
  select gamer_tag, clan, role, main_game, avatar_url from public.profiles where approved;
revoke all on public.roster from anon, authenticated;
grant select on public.roster to anon, authenticated;

-- Run once in Supabase > SQL Editor. Safe to run again.

-- Makes the "Show on landing page" checkboxes work
alter table public.profiles add column if not exists show_on_roster boolean not null default true;

-- Admins must count as official members
update public.profiles set approved = true where role = 'Admin';

-- Landing page roster: admins, plus members who are ticked
create or replace view public.roster as
  select gamer_tag, clan, role, main_game, avatar_url from public.profiles
  where approved and (show_on_roster or role = 'Admin');
revoke all on public.roster from anon, authenticated;
grant select on public.roster to anon, authenticated;
