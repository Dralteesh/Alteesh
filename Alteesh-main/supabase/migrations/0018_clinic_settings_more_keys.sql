-- ينقل ثلاثة حقول من الإعدادات الشخصية إلى إعدادات العيادة المشتركة (clinic_settings):
--   closedThrough  (آخر يوم أُغلق ماليًا: قفل مشترك فلا تفتحه السكرتارية)
--   collectionGoal (هدف التحصيل الشهري للعيادة)
--   incomeSplit    (نسبتا الطبيب والمواد من الدخل)
-- القائمة البيضاء هنا يجب أن تطابق CLINIC_SETTING_KEYS في src/lib/clinicSettings.ts.
-- آمن للتشغيل أكثر من مرة. يتطلب 0017. نفّذه قبل إصدار نسخة التطبيق التي تقرأ هذه المفاتيح من clinic_settings.

create or replace function private.clinic_setting_keys() returns text[]
language sql immutable set search_path to '' as $$
  select array['clinicName','clinicLogo','clinicPhone','clinicAddress','clinicLicense','clinicSpecialty',
               'clinicStamp','docLang','currency','usdRate','workDays','workFrom','workTo',
               'closedThrough','collectionGoal','incomeSplit']::text[]
$$;
revoke all on function private.clinic_setting_keys() from public, anon;
grant execute on function private.clinic_setting_keys() to authenticated;

-- ترحيل القيم الحالية: من إعدادات مالك كل عيادة إلى صف عيادته، دون المساس بمفتاح موجود أصلًا في الصف.
do $$
begin
  if to_regclass('public.user_settings') is not null then
    update public.clinic_settings cs
       set data = cs.data || coalesce((
             select jsonb_object_agg(e.key, e.value)
               from public.clinics c
               join public.user_settings us on us.user_id = c.owner_id and us.id = 'main' and coalesce(us.deleted, false) = false
               cross join lateral jsonb_each(coalesce(us.data, '{}'::jsonb)) e
              where c.id = cs.clinic_id
                and e.key in ('closedThrough','collectionGoal','incomeSplit')
                and not (cs.data ? e.key)), '{}'::jsonb)
     where cs.id = 'main';
  end if;
end $$;
