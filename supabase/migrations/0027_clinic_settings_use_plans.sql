-- إضافة usePlans (خطة العلاج ببنود: تستعملها العيادة أو لا) إلى القائمة البيضاء لإعدادات العيادة المشتركة.
-- القائمة هنا يجب أن تطابق CLINIC_SETTING_KEYS في src/lib/clinicSettings.ts.
-- آمن للتشغيل أكثر من مرة. يتطلب 0018. بدونه يعمل الخيار على الجهاز الذي ضُبط فيه فقط ولا يصل لبقية الأعضاء.

create or replace function private.clinic_setting_keys() returns text[]
language sql immutable set search_path to '' as $$
  select array['clinicName','clinicLogo','clinicPhone','clinicAddress','clinicLicense','clinicSpecialty',
               'clinicStamp','docLang','currency','usdRate','workDays','workFrom','workTo',
               'closedThrough','collectionGoal','incomeSplit','usePlans']::text[]
$$;
revoke all on function private.clinic_setting_keys() from public, anon;
grant execute on function private.clinic_setting_keys() to authenticated;
