-- ============================================================
-- TaskMate - Supabase Schema
-- Applied: 2026-11-26
-- Project: xhnbipehdauijukwcevk (Tugas Mahasiswa)
-- ============================================================

-- UUID extension
create extension if not exists "uuid-ossp";

-- ============================================================
-- TABLE: profiles
-- ============================================================
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  name text not null,
  nim text,
  major text,
  university text default 'Universitas Nusa Bangsa',
  email text,
  avatar_url text,
  role text default 'mahasiswa' check (role in ('mahasiswa', 'dosen', 'admin')),
  created_at timestamp with time zone default timezone('utc', now()),
  updated_at timestamp with time zone default timezone('utc', now())
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

-- ============================================================
-- TABLE: courses
-- ============================================================
create table if not exists public.courses (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  code text,
  lecturer text,
  color text default 'bg-blue-500 text-white',
  created_at timestamp with time zone default timezone('utc', now())
);

alter table public.courses enable row level security;

create policy "Users can manage their own courses"
  on public.courses for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================
-- TABLE: tasks
-- ============================================================
create table if not exists public.tasks (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  course_id uuid references public.courses(id) on delete set null,
  course_name text not null,
  description text,
  deadline_date date,
  deadline_time time,
  priority text default 'Sedang' check (priority in ('Rendah', 'Sedang', 'Tinggi')),
  status text default 'Belum Dikerjakan' check (status in ('Belum Dikerjakan', 'Sedang Dikerjakan', 'Selesai')),
  progress integer default 0 check (progress >= 0 and progress <= 100),
  notes text,
  subtasks jsonb default '[]',
  created_at timestamp with time zone default timezone('utc', now()),
  updated_at timestamp with time zone default timezone('utc', now())
);

alter table public.tasks enable row level security;

create policy "Users can manage their own tasks"
  on public.tasks for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================
-- TABLE: notifications
-- ============================================================
create table if not exists public.notifications (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  message text not null,
  type text default 'system' check (type in ('deadline', 'new', 'reminder', 'system')),
  date text,
  is_read boolean default false,
  task_id uuid references public.tasks(id) on delete set null,
  created_at timestamp with time zone default timezone('utc', now())
);

alter table public.notifications enable row level security;

create policy "Users can manage their own notifications"
  on public.notifications for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================
-- FUNCTION + TRIGGER: auto-create profile on signup
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $func$
begin
  insert into public.profiles (id, name, nim, major, role, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'nim',
    new.raw_user_meta_data->>'major',
    coalesce(new.raw_user_meta_data->>'role', 'mahasiswa'),
    new.email,
    coalesce(new.raw_user_meta_data->>'avatar_url',
      'https://api.dicebear.com/7.x/avataaars/svg?seed=' || new.email)
  );
  return new;
end;
$func$;

-- Revoke public execute access (function is only called by trigger)
revoke execute on function public.handle_new_user() from anon, authenticated, public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
