-- Run this once in your Supabase Dashboard -> SQL Editor

create extension if not exists "pgcrypto";

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  fingerprint text not null,
  title text not null,
  author text default '',
  format text not null check (format in ('pdf', 'epub')),
  drive_file_id text,
  cover_url text,
  file_size bigint default 0,
  last_location text,
  progress numeric default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, fingerprint)
);

create table if not exists public.highlights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  book_fingerprint text not null,
  selected_text text not null,
  note text not null default '',
  color text not null default 'yellow' check (color in ('yellow', 'green', 'blue', 'pink')),
  tags text[] not null default '{}',
  location text not null,
  page_or_chapter text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_books_user on public.books(user_id);
create index if not exists idx_highlights_book on public.highlights(book_id);
create index if not exists idx_highlights_user on public.highlights(user_id);

alter table public.books enable row level security;
alter table public.highlights enable row level security;

create policy "Users manage their own books"
  on public.books
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage their own highlights"
  on public.highlights
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant usage on schema public to anon, authenticated;
grant all on table public.books to authenticated;
grant all on table public.highlights to authenticated;

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  location text not null,
  label text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, book_id, location)
);

create index if not exists idx_bookmarks_book on public.bookmarks(book_id);
alter table public.bookmarks enable row level security;

create policy "Users manage their own bookmarks"
  on public.bookmarks
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant all on table public.bookmarks to authenticated;

create table if not exists public.reading_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  read_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, read_date)
);

create index if not exists idx_reading_days_user on public.reading_days(user_id);
alter table public.reading_days enable row level security;

create policy "Users manage their own reading days"
  on public.reading_days
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant all on table public.reading_days to authenticated;
