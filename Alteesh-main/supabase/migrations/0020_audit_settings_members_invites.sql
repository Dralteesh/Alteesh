-- يوسّع سجل النشاط ليشمل: إعدادات العيادة (clinic_settings)، الأعضاء (clinic_members: انضمام/إزالة)، الدعوات (clinic_invites: إنشاء/استعمال).
-- كان تدقيق هذه الثلاثة غائبًا (روجع 2026-12-10). يتطلب 0015 و0016 و0017. آمن للتشغيل أكثر من مرة.
-- لا يسجّل محتوى الإعدادات ولا رمز الدعوة كاملًا: الإعدادات بلا label، والدعوة بأول 3 خانات فقط.
-- ملاحظة: قبل التطبيق خذ نسخة احتياطية (Supabase ← Database ← Backups) كما في ROADMAP-AI.md 4.5.

-- 1) الإعدادات: بنفس شكل بقية الجداول (data/deleted) فيصلح مشغّل audit_row نفسه
do $$
begin
  if to_regclass('public.clinic_settings') is not null then
    drop trigger if exists clinic_settings_audit on public.clinic_settings;
    create trigger clinic_settings_audit after insert or update on public.clinic_settings
      for each row execute function private.audit_row();
  end if;
end $$;

-- 2) الأعضاء والدعوات: لا data/deleted فيهما، فمشغّل مخصّص
create or replace function private.audit_membership() returns trigger
language plpgsql security definer set search_path to '' as $$
declare act text; iid text; lbl text; cid uuid;
begin
  if (select auth.uid()) is null then return coalesce(new, old); end if; -- ترحيلات/خدمة/حذف حسابات: لا تسجيل
  if tg_table_name = 'clinic_members' then
    if tg_op = 'INSERT' then act := 'create'; cid := new.clinic_id; iid := new.user_id::text; lbl := new.role;
    elsif tg_op = 'DELETE' then act := 'delete'; cid := old.clinic_id; iid := old.user_id::text; lbl := old.role;
    else return new; end if;
  else -- clinic_invites
    if tg_op = 'INSERT' then act := 'create'; cid := new.clinic_id; iid := left(new.code, 3) || '…'; lbl := new.role;
    elsif tg_op = 'UPDATE' and old.used_at is null and new.used_at is not null then
      act := 'update'; cid := new.clinic_id; iid := left(new.code, 3) || '…'; lbl := new.role || ' (استُعملت)';
    else return new; end if;
  end if;
  if not exists (select 1 from public.clinics c where c.id = cid) then return coalesce(new, old); end if; -- عيادة تُحذف الآن
  insert into public.clinic_audit (clinic_id, user_id, table_name, item_id, action, label)
  values (cid, (select auth.uid()), tg_table_name::text, iid, act, lbl);
  return coalesce(new, old);
end;
$$;
revoke all on function private.audit_membership() from public, anon, authenticated;

do $$
begin
  if to_regclass('public.clinic_members') is not null then
    drop trigger if exists clinic_members_audit on public.clinic_members;
    create trigger clinic_members_audit after insert or delete on public.clinic_members
      for each row execute function private.audit_membership();
  end if;
  if to_regclass('public.clinic_invites') is not null then
    drop trigger if exists clinic_invites_audit on public.clinic_invites;
    create trigger clinic_invites_audit after insert or update on public.clinic_invites
      for each row execute function private.audit_membership();
  end if;
end $$;
