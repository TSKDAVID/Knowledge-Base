-- Run this once in Supabase Dashboard -> SQL Editor

-- 1. Organization member profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  role text not null default 'member' check (role in ('superadmin', 'member')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Automatically create a profile when a user is created/invited
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role, active)
  values (
    new.id,
    lower(new.email),
    case when lower(new.email) = 'davit@chaster.ge' then 'superadmin' else 'member' end,
    true
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles if any auth users already exist
insert into public.profiles (id, email, role, active)
select
  id,
  lower(email),
  case when lower(email) = 'davit@chaster.ge' then 'superadmin' else 'member' end,
  true
from auth.users
on conflict (id) do nothing;

-- 2. Articles table
create table if not exists public.articles (
  id bigint generated always as identity primary key,
  slug text unique not null,
  title text not null,
  summary text not null default '',
  category text not null default '',
  admin_path text not null default '',
  requires text not null default '',
  access_level text not null default '',
  access_notes text not null default '',
  tags jsonb not null default '[]'::jsonb,
  html text not null default '',
  text text not null default '',
  author_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_articles_updated_at on public.articles (updated_at desc);

-- 3. Role helper functions (security definer avoids RLS recursion)
create or replace function public.is_active_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and active = true
  );
$$;

create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'superadmin' and active = true
  );
$$;

-- 4. Row Level Security
alter table public.profiles enable row level security;
alter table public.articles enable row level security;

-- Profiles policies
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_superadmin());

drop policy if exists "Superadmin updates profiles" on public.profiles;
create policy "Superadmin updates profiles"
  on public.profiles for update
  using (public.is_superadmin())
  with check (public.is_superadmin());

-- Articles policies (active organization members only)
drop policy if exists "Members read articles" on public.articles;
create policy "Members read articles"
  on public.articles for select
  using (public.is_active_member());

drop policy if exists "Members insert articles" on public.articles;
create policy "Members insert articles"
  on public.articles for insert
  with check (public.is_active_member());

drop policy if exists "Members update articles" on public.articles;
create policy "Members update articles"
  on public.articles for update
  using (public.is_active_member())
  with check (public.is_active_member());

drop policy if exists "Members delete articles" on public.articles;
create policy "Members delete articles"
  on public.articles for delete
  using (public.is_active_member());

-- 5. Table & sequence grants for signed-in users (RLS still enforces row-level access)
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.articles to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- 6. Sections (client work vs developer) and article kinds (guide vs code snippet)
-- Safe to re-run. Existing articles become section='client', kind='guide'.
alter table public.articles add column if not exists section text not null default 'client';
alter table public.articles add column if not exists kind text not null default 'guide';
alter table public.articles add column if not exists language text not null default '';
alter table public.articles add column if not exists code text not null default '';

alter table public.articles drop constraint if exists articles_section_check;
alter table public.articles add constraint articles_section_check check (section in ('client', 'dev'));
alter table public.articles drop constraint if exists articles_kind_check;
alter table public.articles add constraint articles_kind_check check (kind in ('guide', 'snippet'));

create index if not exists idx_articles_section_kind on public.articles (section, kind, updated_at desc);
