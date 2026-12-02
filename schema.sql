-- Gifted Mind customer chat database. Run the whole file in Supabase SQL Editor.
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text,
 phone text,
 email text,
 role text not null default 'customer' check (role in ('customer','admin')),
 created_at timestamptz not null default now()
);
-- Keep existing installations compatible with the customer chat version.
alter table public.profiles add column if not exists email text;
update public.profiles p set email=u.email from auth.users u where p.id=u.id and p.email is null;
alter table public.profiles alter column role set default 'customer';
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('customer','admin'));
create table if not exists public.chat_messages (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references public.profiles(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 sender_role text not null check (sender_role in ('customer','admin')),
 body text not null check (length(trim(body)) between 1 and 5000),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.chat_messages enable row level security;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.profiles(id,full_name,phone,email) values(new.id,new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'phone',new.email);
 return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;
drop policy if exists "Read own profile or admin" on public.profiles;
drop policy if exists "Update own profile" on public.profiles;
drop policy if exists "Student create own requests" on public.service_requests;
drop policy if exists "Read own requests or admin" on public.service_requests;
drop policy if exists "Admin update requests" on public.service_requests;
drop policy if exists "Customers read own profile or admin" on public.profiles;
create policy "Customers read own profile or admin" on public.profiles for select using (id=auth.uid() or public.is_admin());
drop policy if exists "Customer update own profile" on public.profiles;
create policy "Customer update own profile" on public.profiles for update using (id=auth.uid()) with check (id=auth.uid() and role='customer');
drop policy if exists "Customer and admin read chat" on public.chat_messages;
create policy "Customer and admin read chat" on public.chat_messages for select using (customer_id=auth.uid() or public.is_admin());
drop policy if exists "Customer and admin send chat" on public.chat_messages;
create policy "Customer and admin send chat" on public.chat_messages for insert with check (
 sender_id=auth.uid() and (
  (sender_role='customer' and customer_id=auth.uid()) or
  (sender_role='admin' and public.is_admin())
 )
);
-- Admin inbox can see customer profile details; customers can only see their own profile.
-- Create your account in the app first, then run this owner promotion statement:
-- update public.profiles set role='admin' where email='roqeebayomideazeez476@gmail.com';
