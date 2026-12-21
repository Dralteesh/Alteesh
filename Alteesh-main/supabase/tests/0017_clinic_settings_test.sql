-- اختبار 0017 (إعدادات العيادة المشتركة) على Postgres محلي. يتطلب 0013 و0014 و0017. للقاعدة المحلية فقط.
-- يُشغَّل كما بقية الاختبارات: psql -f supabase/tests/0017_clinic_settings_test.sql
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
\set D '00000000-0000-0000-0000-00000000000d'
grant all on all tables in schema public to authenticated;
insert into auth.users(id,email) values (:'A','a@x'),(:'B','b@x'),(:'C','c@x'),(:'D','d@x');

set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false) \gset
select private.personal_clinic(:'A') as cid \gset

-- 1) العيادة الشخصية الجديدة تُنشأ ومعها صف إعدادات (المتوقع: 1)
select count(*) as A_has_settings_row_expect1 from public.clinic_settings where clinic_id = :'cid';

-- 2) المالك يكتب؛ المفاتيح خارج القائمة البيضاء تُحذف (المتوقع: clinicName و currency فقط، بلا secret ولا doctorName)
insert into public.clinic_settings(clinic_id,id,data) values (:'cid','main','{"clinicName":"عيادة الأمل","currency":"$","secret":"x","doctorName":"د. أ"}')
  on conflict (clinic_id,id) do update set data = excluded.data, deleted = excluded.deleted;
select data as whitelisted_expect_name_currency_only from public.clinic_settings where clinic_id = :'cid';

-- 3) سكرتيرة: تقرأ ولا تكتب
select public.create_invite(:'cid','secretary') as code_sec \gset
select set_config('request.jwt.claim.sub', :'B', false) \gset
select public.join_clinic(:'code_sec') is not null as B_joined;
select data ->> 'clinicName' as B_reads_name_expect_الأمل from public.clinic_settings where clinic_id = :'cid';
\set ON_ERROR_STOP 0
insert into public.clinic_settings(clinic_id,id,data) values (:'cid','main','{"clinicName":"اختراق"}')
  on conflict (clinic_id,id) do update set data = excluded.data;   -- المتوقع: رفض RLS
\set ON_ERROR_STOP 1
update public.clinic_settings set data = '{"clinicName":"اختراق"}' where clinic_id = :'cid';  -- المتوقع: UPDATE 0
select set_config('request.jwt.claim.sub', :'A', false) \gset
select data ->> 'clinicName' as still_الأمل_expect from public.clinic_settings where clinic_id = :'cid';

-- 4) طبيب: يكتب
select public.create_invite(:'cid','doctor') as code_doc \gset
select set_config('request.jwt.claim.sub', :'C', false) \gset
select public.join_clinic(:'code_doc') is not null as C_joined;
update public.clinic_settings set data = '{"clinicName":"عيادة الأمل","currency":"$","clinicPhone":"+963"}' where clinic_id = :'cid';
select data ->> 'clinicPhone' as doctor_wrote_phone_expect from public.clinic_settings where clinic_id = :'cid';

-- 5) غريب لا يرى شيئًا (المتوقع: 0)
select set_config('request.jwt.claim.sub', :'D', false) \gset
select count(*) as outsider_sees_expect0 from public.clinic_settings where clinic_id = :'cid';

-- 6) create_clinic تزرع صف إعدادات فارغًا لعيادة جديدة (المتوقع: 1)
select public.create_clinic('عيادة ثانية') as cid2 \gset
select count(*) as new_clinic_has_row_expect1 from public.clinic_settings where clinic_id = :'cid2';
