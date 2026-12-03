-- Run this in the SQL Editor of a NEW Supabase project for Masifa Alumni.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Alumni member',
  graduation_year text,
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(post_id,user_id)
);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;

create policy "Profiles are visible to signed-in members" on public.profiles
for select to authenticated using (true);
create policy "Members can create their own profile" on public.profiles
for insert to authenticated with check (auth.uid() = id);
create policy "Members can update their own profile" on public.profiles
for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "Signed-in members can read posts" on public.posts
for select to authenticated using (true);
create policy "Members can publish their own posts" on public.posts
for insert to authenticated with check (auth.uid() = author_id);
create policy "Authors can delete their own posts" on public.posts
for delete to authenticated using (auth.uid() = author_id);

create policy "Signed-in members can read likes" on public.likes
for select to authenticated using (true);
create policy "Members can like as themselves" on public.likes
for insert to authenticated with check (auth.uid() = user_id);
create policy "Members can remove their own likes" on public.likes
for delete to authenticated using (auth.uid() = user_id);

-- Automatically create a profile whenever someone registers.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, graduation_year)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    nullif(new.raw_user_meta_data->>'graduation_year', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, delete on public.posts to authenticated;
grant select, insert, delete on public.likes to authenticated;
