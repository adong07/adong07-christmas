-- Run once in the Supabase SQL editor for a dedicated project.
create table if not exists public.village (
  id uuid primary key,
  doc jsonb not null
);
alter table public.village enable row level security;
revoke all on public.village from anon, authenticated;
grant select, insert, update, delete on public.village to service_role;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('christmas', 'christmas', true, 524288, array['image/webp'])
on conflict (id) do update set public=true, file_size_limit=524288, allowed_mime_types=array['image/webp'];
