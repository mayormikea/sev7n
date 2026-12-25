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
