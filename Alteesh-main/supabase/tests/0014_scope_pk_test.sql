-- اختبار 0014 على Postgres محلي (محاكاة Supabase): upsert العميل القديم والجديد، تعديل عضو لسجل كاتبه، إخفاء البريد، الإزالة. للقاعدة المحلية فقط.
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
grant all on all tables in schema public to authenticated;
insert into auth.users(id,email) values (:'A','a@x'),(:'B','b@x');
update public.profiles set display_name='د. أ' where id=:'A';
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false) \gset
select private.personal_clinic(:'A') as cid \gset
-- عميل قديم: upsert على (user_id,id)
insert into public.clinic_patients(user_id,id,data) values (:'A','p1','{"v":1}') on conflict (user_id,id) do update set data=excluded.data;
insert into public.clinic_patients(user_id,id,data) values (:'A','p1','{"v":2}') on conflict (user_id,id) do update set data=excluded.data;
select data->>'v' as old_client_upsert_expect2 from public.clinic_patients where id='p1';
-- عميل جديد: upsert على (clinic_id,id) بلا user_id
insert into public.clinic_patients(clinic_id,id,data,deleted) values (:'cid','p2','{"v":1}',false) on conflict (clinic_id,id) do update set data=excluded.data, deleted=excluded.deleted;
insert into public.clinic_patients(clinic_id,id,data,deleted) values (:'cid','p2','{"v":3}',false) on conflict (clinic_id,id) do update set data=excluded.data, deleted=excluded.deleted;
select data->>'v' as new_client_upsert_expect3 from public.clinic_patients where id='p2';
select public.create_invite(:'cid','secretary') as code \gset
select set_config('request.jwt.claim.sub', :'B', false) \gset
select public.join_clinic(:'code') is not null as B_joined;
-- B (عضو) يعدّل سجلًا كتبه A عبر upsert على (clinic_id,id)
insert into public.clinic_patients(clinic_id,id,data,deleted) values (:'cid','p2','{"v":9}',false) on conflict (clinic_id,id) do update set data=excluded.data, deleted=excluded.deleted;
select data->>'v' as member_edit_expect9, (user_id=:'A') as author_preserved_expect_t, count(*) over () as one_row_expect1 from public.clinic_patients where id='p2';
select count(*) as B_total_patients_expect2 from public.clinic_patients;
select member_role, display_name, email is null as email_hidden_from_member from public.clinic_member_list(:'cid') order by member_role;
select set_config('request.jwt.claim.sub', :'A', false) \gset
select member_role, email from public.clinic_member_list(:'cid') order by member_role;
select public.remove_member(:'cid', :'B');
select set_config('request.jwt.claim.sub', :'B', false) \gset
select count(*) as B_after_removal_expect0 from public.clinic_patients;
\set ON_ERROR_STOP 0
select 'B member list after removal (expect error)';
select * from public.clinic_member_list(:'cid');
