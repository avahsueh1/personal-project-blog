import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
test('Gallery RLS protects drafts and all mutations from visitors and unrelated users',async()=>{
 const db=new PGlite();
 const owner='11111111-1111-4111-8111-111111111111', stranger='22222222-2222-4222-8222-222222222222';
 const photo=owner+'/33333333-3333-4333-8333-333333333333.jpg';
 try{
 await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
 alter table storage.objects enable row level security;
 create function storage.foldername(name text) returns text[] language sql immutable as $$select string_to_array(name,'/')$$;
 grant usage on schema public,auth,storage to anon,authenticated;
 grant select,insert,delete on storage.objects to anon,authenticated;
 insert into auth.users values('${owner}'),('${stranger}');`);
 await db.exec(fs.readFileSync('supabase/gallery-setup.sql','utf8'));
 await db.exec(`insert into public.gallery_owners(owner_id) values('${owner}');`);
 async function role(name,uid=''){await db.exec(`reset role; set request.jwt.claim.sub='${uid}'; set role ${name};`);}
 await role('authenticated',owner);
 await db.query('insert into gallery_photos(path,caption,alt_text,category) values($1,$2,$3,$4)',[photo,'A photo','Description','Family']);
 await db.query("insert into storage.objects(bucket_id,name) values('gallery',$1)",[photo]);
 assert.equal((await db.query('select * from gallery_photos')).rows.length,1);
 assert.equal((await db.query('select * from storage.objects')).rows.length,1);
 for(const [name,uid] of [['anon',''],['authenticated',stranger]]){
  await role(name,uid);
  assert.equal((await db.query('select * from gallery_photos')).rows.length,0,'private row hidden');
  assert.equal((await db.query('select * from storage.objects')).rows.length,0,'private storage hidden');
  await assert.rejects(db.query('insert into gallery_photos(path,caption,alt_text,category) values($1,$2,$3,$4)',[uid+'/44444444-4444-4444-8444-444444444444.jpg','Bad','Bad','Family']));
  await assert.rejects(db.query("insert into storage.objects(bucket_id,name) values('gallery',$1)",[photo]));
  await assert.rejects(db.query('insert into gallery_owners(owner_id) values($1)',[stranger]));
 }
 await role('authenticated',owner);
 await db.exec('update gallery_photos set published=true');
 for(const [name,uid] of [['anon',''],['authenticated',stranger]]){
  await role(name,uid);
  assert.equal((await db.query('select * from gallery_photos')).rows.length,1);
  assert.equal((await db.query('select * from storage.objects')).rows.length,1);
  if(name==='authenticated'){
   assert.equal((await db.query("update gallery_photos set caption='Hijack' returning *")).rows.length,0);
   assert.equal((await db.query('delete from gallery_photos returning *')).rows.length,0);
   assert.equal((await db.query('delete from storage.objects returning *')).rows.length,0);
  }else await assert.rejects(db.exec("update gallery_photos set caption='Hijack'"));
 }
 await role('authenticated',owner);
 await db.exec('update gallery_photos set published=false');
 await role('anon');assert.equal((await db.query('select * from storage.objects')).rows.length,0);
 await role('authenticated',owner);
 assert.equal((await db.query('delete from gallery_photos returning *')).rows.length,1);
 assert.equal((await db.query('delete from storage.objects returning *')).rows.length,1);
 }finally{await db.close();}
});
