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
