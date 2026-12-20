-- اختبار 0020 (تدقيق الإعدادات والأعضاء والدعوات) على Postgres محلي. يتطلب 0013 و0014 و0015 و0017 و0020. للقاعدة المحلية فقط.
-- لم يُشغَّل آليًا في بيئة التطوير؛ المتوقع بجانب كل استعلام. (الجزء الأساسي فُحص على قاعدة Alteesh داخل عملية تُلغى.)
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
grant all on all tables in schema public to authenticated;
insert into auth.users(id,email) values (:'A','a@x'),(:'B','b@x');
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false) \gset
select private.personal_clinic(:'A') as cid \gset
select public.create_invite(:'cid','secretary') as code \gset
select set_config('request.jwt.claim.sub', :'B', false) \gset
select public.join_clinic(:'code') is not null as B_joined;                      -- t
select set_config('request.jwt.claim.sub', :'A', false) \gset
update public.clinic_settings set data = jsonb_set(data, '{clinicName}', '"عيادة س"') where clinic_id = :'cid';
select public.remove_member(:'cid', :'B');
select who, table_name, action, label from public.clinic_audit_list(:'cid') order by at;
-- المتوقع (بالترتيب): clinic_invites create secretary | clinic_members create secretary | clinic_invites update 'secretary (استُعملت)'
--                     | clinic_settings update (بلا label) | clinic_members delete secretary
select item_id from public.clinic_audit where table_name = 'clinic_invites' and clinic_id = :'cid';
-- المتوقع: رمز مقتطع بثلاث خانات + … وليس الرمز كاملًا
