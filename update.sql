-- Run once in Supabase > SQL Editor. Safe to run again.
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists approved boolean not null default true;
alter table public.profiles alter column approved set default false;
alter table public.profiles add column if not exists show_on_roster boolean not null default true;

-- Admins and leaders are always official members
update public.profiles set approved = true where role in ('Admin','Leader');

-- Landing page roster: approved and ticked accounts, admin included
create or replace view public.roster as
  select gamer_tag, clan, role, main_game, avatar_url from public.profiles where approved and show_on_roster;
revoke all on public.roster from anon, authenticated;
grant select on public.roster to anon, authenticated;

-- Profile picture storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
drop policy if exists own_avatar on storage.objects;
create policy own_avatar on storage.objects for all to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
