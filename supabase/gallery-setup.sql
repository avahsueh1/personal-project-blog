-- Apply to a dedicated personal Supabase project, after review.
-- This migration authorizes NOBODY until a trusted administrator inserts the
-- owner's confirmed auth.users UUID into gallery_owners. Never authorize by
-- user_metadata or let clients write the owner table.
begin;
create table public.gallery_owners (
  singleton boolean primary key default true check(singleton),
  owner_id uuid not null unique references auth.users(id) on delete cascade
);
alter table public.gallery_owners enable row level security;
revoke all on public.gallery_owners from anon, authenticated;
grant select on public.gallery_owners to authenticated;
create policy "Owner can check own access" on public.gallery_owners for select to authenticated
  using(owner_id = (select auth.uid()));
create table public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  path text not null unique check(path ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.jpg$'),
  caption text not null check(length(trim(caption)) between 1 and 300),
  alt_text text not null check(length(trim(alt_text)) between 1 and 500),
  category text not null check(category in ('Little adventures','Family','Dogs','Everyday')),
  published boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.gallery_photos enable row level security;
revoke all on public.gallery_photos from anon, authenticated;
grant select on public.gallery_photos to anon, authenticated;
grant insert,update,delete on public.gallery_photos to authenticated;
create policy "Visitors see published photos" on public.gallery_photos for select to anon, authenticated using(published);
create policy "Owner reads drafts" on public.gallery_photos for select to authenticated
  using(exists(select 1 from public.gallery_owners where owner_id=(select auth.uid())));
create policy "Owner adds photos" on public.gallery_photos for insert to authenticated
  with check(exists(select 1 from public.gallery_owners where owner_id=(select auth.uid())) and split_part(path,'/',1)=(select auth.uid())::text);
create policy "Owner edits photos" on public.gallery_photos for update to authenticated
  using(exists(select 1 from public.gallery_owners where owner_id=(select auth.uid())))
  with check(exists(select 1 from public.gallery_owners where owner_id=(select auth.uid())) and split_part(path,'/',1)=(select auth.uid())::text);
create policy "Owner deletes photos" on public.gallery_photos for delete to authenticated
  using(exists(select 1 from public.gallery_owners where owner_id=(select auth.uid())));
create index gallery_photos_public_date on public.gallery_photos(created_at desc) where published;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('gallery','gallery',false,6291456,array['image/jpeg']);
create policy "Visitors read published gallery images" on storage.objects for select to anon, authenticated
  using(bucket_id='gallery' and exists(select 1 from public.gallery_photos where path=name and published));
create policy "Owner reads gallery images" on storage.objects for select to authenticated
  using(bucket_id='gallery' and exists(select 1 from public.gallery_owners where owner_id=(select auth.uid())));
create policy "Owner uploads gallery images" on storage.objects for insert to authenticated
  with check(bucket_id='gallery' and (storage.foldername(name))[1]=(select auth.uid())::text
    and exists(select 1 from public.gallery_owners where owner_id=(select auth.uid())));
create policy "Owner deletes gallery images" on storage.objects for delete to authenticated
  using(bucket_id='gallery' and exists(select 1 from public.gallery_owners where owner_id=(select auth.uid())));
commit;
