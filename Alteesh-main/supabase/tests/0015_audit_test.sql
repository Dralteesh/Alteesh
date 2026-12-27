-- اختبار 0015 (سجل النشاط) على Postgres محلي. يتطلب 0013 و0014. للقاعدة المحلية فقط.
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
grant all on all tables in schema public to authenticated;
insert into auth.users(id,email) values (:'A','a@x'),(:'B','b@x');
update public.profiles set display_name='د. أ' where id=:'A';
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false) \gset
select private.personal_clinic(:'A') as cid \gset
insert into public.clinic_patients(clinic_id,id,data,deleted) values (:'cid','p1','{"name":"سعد"}',false) on conflict (clinic_id,id) do update set data=excluded.data, deleted=excluded.deleted;
insert into public.clinic_patients(clinic_id,id,data,deleted) values (:'cid','p1','{"name":"سعد"}',false) on conflict (clinic_id,id) do update set data=excluded.data, deleted=excluded.deleted;
select count(*) as same_data_not_logged_expect1 from public.clinic_audit;
select public.create_invite(:'cid','secretary') as code \gset
select set_config('request.jwt.claim.sub', :'B', false) \gset
select public.join_clinic(:'code') is not null as B_joined;
insert into public.clinic_patients(clinic_id,id,data,deleted) values (:'cid','p1','{"name":"سعد ب"}',false) on conflict (clinic_id,id) do update set data=excluded.data, deleted=excluded.deleted;
insert into public.clinic_patients(clinic_id,id,data,deleted) values (:'cid','p1','{}',true) on conflict (clinic_id,id) do update set data=excluded.data, deleted=excluded.deleted;
select count(*) as B_cannot_read_audit_expect0 from public.clinic_audit;
\set ON_ERROR_STOP 0
select * from public.clinic_audit_list(:'cid');
\set ON_ERROR_STOP 1
select set_config('request.jwt.claim.sub', :'A', false) \gset
select who, action, label from public.clinic_audit_list(:'cid') order by at;
