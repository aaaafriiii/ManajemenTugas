import { createClient } from '@supabase/supabase-js';

// ======================================================
// KONFIGURASI SUPABASE
// ======================================================
// Langkah setup:
// 1. Buat akun di https://supabase.com
// 2. Buat project baru
// 3. Masuk ke Settings > API
// 4. Copy "Project URL" dan "anon public" key
// 5. Buat file .env di root proyek, lalu isi:
//    VITE_SUPABASE_URL=https://xxxx.supabase.co
//    VITE_SUPABASE_ANON_KEY=eyJhbGci...
// 6. Jalankan SQL schema di bawah ini di Supabase SQL Editor
// ======================================================

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

// Validasi konfigurasi
if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '[Supabase] Environment variables tidak ditemukan.\n' +
    'Buat file .env dan isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.\n' +
    'Aplikasi akan berjalan dengan mode localStorage (offline).'
  );
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  }
);

// Flag untuk cek apakah Supabase tersedia
export const isSupabaseConfigured =
  !!supabaseUrl &&
  !!supabaseAnonKey &&
  !supabaseUrl.includes('placeholder') &&
  !supabaseAnonKey.includes('placeholder');

export type SupabaseClient = typeof supabase;

// ======================================================
// SQL SCHEMA — Jalankan di Supabase SQL Editor
// ======================================================
/*

-- 1. Aktifkan UUID extension
create extension if not exists "uuid-ossp";

-- 2. Tabel profil pengguna (extends auth.users bawaan Supabase)
create table public.profiles (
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

-- RLS (Row Level Security) untuk profiles
alter table public.profiles enable row level security;
create policy "Users can view their own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id);
create policy "Users can insert their own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- 3. Tabel mata kuliah (courses)
create table public.courses (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  code text,
  lecturer text,
  color text default 'bg-blue-500 text-white',
  created_at timestamp with time zone default timezone('utc', now())
);

-- RLS untuk courses
alter table public.courses enable row level security;
create policy "Users can manage their own courses"
  on public.courses for all using (auth.uid() = user_id);

-- 4. Tabel tugas (tasks)
create table public.tasks (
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

-- RLS untuk tasks
alter table public.tasks enable row level security;
create policy "Users can manage their own tasks"
  on public.tasks for all using (auth.uid() = user_id);

-- 5. Tabel notifikasi
create table public.notifications (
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

-- RLS untuk notifications
alter table public.notifications enable row level security;
create policy "Users can manage their own notifications"
  on public.notifications for all using (auth.uid() = user_id);

-- 6. Trigger untuk auto-create profile setelah register
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'avatar_url',
      'https://api.dicebear.com/7.x/avataaars/svg?seed=' || new.email)
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

*/
