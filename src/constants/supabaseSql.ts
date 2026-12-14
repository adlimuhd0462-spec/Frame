export const SUPABASE_SETUP_SQL = `-- VowFrame Wedding QR Wall — Supabase Schema & Storage Setup
-- Run this entire script once in your Supabase Dashboard -> SQL Editor.

-- 1. Events table (stores each couple's wedding configuration)
create table if not exists public.photo_events (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null unique,
  couple_names text not null,
  event_title text not null default 'Wedding Celebration',
  wedding_date text not null,
  theme_color text not null default 'sage',
  created_at timestamptz not null default now()
);

-- 2. Uploads table (stores guest photos and 15-second videos)
create table if not exists public.wedding_uploads (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null references public.photo_events(event_slug) on update cascade on delete cascade,
  guest_name text not null,
  caption text,
  media_url text not null,
  media_type text not null check (media_type in ('image', 'video')),
  storage_path text not null,
  likes_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_wedding_uploads_event_created
  on public.wedding_uploads (event_slug, created_at desc);

-- 3. Enable Row Level Security with public guest wall policies
alter table public.photo_events enable row level security;
alter table public.wedding_uploads enable row level security;

drop policy if exists "Public read photo_events" on public.photo_events;
create policy "Public read photo_events"
  on public.photo_events for select
  using (true);

drop policy if exists "Public upsert photo_events" on public.photo_events;
create policy "Public upsert photo_events"
  on public.photo_events for insert
  with check (true);

drop policy if exists "Public update photo_events" on public.photo_events;
create policy "Public update photo_events"
  on public.photo_events for update
  using (true)
  with check (true);

drop policy if exists "Public read wedding_uploads" on public.wedding_uploads;
create policy "Public read wedding_uploads"
  on public.wedding_uploads for select
  using (true);

drop policy if exists "Public insert wedding_uploads" on public.wedding_uploads;
create policy "Public insert wedding_uploads"
  on public.wedding_uploads for insert
  with check (true);

drop policy if exists "Public update wedding_uploads" on public.wedding_uploads;
create policy "Public update wedding_uploads"
  on public.wedding_uploads for update
  using (true)
  with check (true);

drop policy if exists "Public delete wedding_uploads" on public.wedding_uploads;
create policy "Public delete wedding_uploads"
  on public.wedding_uploads for delete
  using (true);

-- 4. Public Storage Bucket: wedding-media
insert into storage.buckets (id, name, public)
values ('wedding-media', 'wedding-media', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read wedding-media" on storage.objects;
create policy "Public read wedding-media"
  on storage.objects for select
  using (bucket_id = 'wedding-media');

drop policy if exists "Public upload wedding-media" on storage.objects;
create policy "Public upload wedding-media"
  on storage.objects for insert
  with check (bucket_id = 'wedding-media');

drop policy if exists "Public delete wedding-media" on storage.objects;
create policy "Public delete wedding-media"
  on storage.objects for delete
  using (bucket_id = 'wedding-media');

-- 5. Enable Realtime updates for live wedding wall sync
do $$
begin
  alter publication supabase_realtime add table public.wedding_uploads;
exception
  when duplicate_object then null;
end $$;
`;
