-- مخزن خاص لصور المرضى المشفّرة: كل مستخدم يصل إلى مجلده وحده (اسم المجلد = معرّفه). آمن للتكرار.
insert into storage.buckets (id, name, public, file_size_limit)
values ('patient-photos', 'patient-photos', false, 15728640)
on conflict (id) do nothing;

drop policy if exists "patient photos own folder" on storage.objects;
create policy "patient photos own folder" on storage.objects
  for all to authenticated
  using (bucket_id = 'patient-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'patient-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
