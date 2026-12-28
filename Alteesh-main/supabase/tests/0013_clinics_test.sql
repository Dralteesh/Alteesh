-- اختبار صلاحيات 0013 على Postgres محلي بمحاكاة Supabase (auth.users, auth.uid(), الأدوار anon/authenticated). ليس لتشغيله على مشروعك الحي.
-- يُشغَّل بعد 0001..0013 على قاعدة فارغة؛ كل سطر نتيجته محدّدة في اسم العمود (…_expect0 …).
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
\set D '00000000-0000-0000-0000-00000000000d'
grant all on all tables in schema public to authenticated;
insert into auth.users(id) values (:'A'),(:'B'),(:'C'),(:'D');
select count(*) as clinics_after_signup from public.clinics;
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into public.clinic_patients(id,data) values ('p1','{"name":"x"}');
insert into public.clinic_perio_charts(id,data) values ('c1','{}');
select clinic_id is not null as legacy_insert_fills_clinic_id from public.clinic_patients where id='p1';
select public.create_invite(public.personal_clinic(:'A'),'secretary') as code \gset
select public.create_invite(public.personal_clinic(:'A'),'assistant') as code2 \gset
select set_config('request.jwt.claim.sub', :'B', false);
select public.join_clinic(:'code') is not null as B_joined;
select count(*) as B_sees_patient_expect1 from public.clinic_patients;
select count(*) as B_sees_perio_expect0 from public.clinic_perio_charts;
insert into public.clinic_appointments(id,data,clinic_id) values ('a1','{}', public.personal_clinic(:'A'));
select count(*) as B_appts_expect1 from public.clinic_appointments;
update public.clinic_patients set data='{"name":"y"}' where id='p1';
select data->>'name' as B_edited_expect_y from public.clinic_patients where id='p1';
select set_config('request.jwt.claim.sub', :'D', false);
select public.join_clinic(:'code2') is not null as D_joined;
select count(*) as D_reads_appts_expect1 from public.clinic_appointments;
select count(*) as D_payments_expect0 from public.clinic_payments;
select set_config('request.jwt.claim.sub', :'C', false);
select count(*) as C_patients_expect0 from public.clinic_patients;
select count(*) as C_members_expect1 from public.clinic_members;
select set_config('request.jwt.claim.sub', :'A', false);
select public.remove_member(public.personal_clinic(:'A'), :'B');
select set_config('request.jwt.claim.sub', :'B', false);
select count(*) as B_after_removal_expect0 from public.clinic_patients;

-- حقن صفوف في عيادة غيرك يجب أن يُعاد توجيهه إلى عيادتك:
