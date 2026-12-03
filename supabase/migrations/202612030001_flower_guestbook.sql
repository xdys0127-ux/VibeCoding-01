begin;

create table if not exists public.flower_guestbook (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 24 and name ~ '[^[:space:]]'),
  message text not null check (char_length(message) between 1 and 200 and message ~ '[^[:space:]]'),
  flower smallint not null default floor(random() * 10)::int check (flower between 0 and 9),
  x real not null default random() check (x between 0 and 1),
  y real not null default random() check (y between 0 and 1),
  created_at timestamptz not null default now()
);

create index if not exists flower_guestbook_newest
  on public.flower_guestbook (created_at desc, id desc);

alter table public.flower_guestbook enable row level security;
revoke all on table public.flower_guestbook from public, anon, authenticated;
grant usage on schema public to anon;
grant select, insert (id, name, message) on public.flower_guestbook to anon;

drop policy if exists "Visitors read flowers" on public.flower_guestbook;
create policy "Visitors read flowers" on public.flower_guestbook
  for select to anon using (true);

drop policy if exists "Visitors plant flowers" on public.flower_guestbook;
create policy "Visitors plant flowers" on public.flower_guestbook
  for insert to anon with check (true);

notify pgrst, 'reload schema';
commit;
