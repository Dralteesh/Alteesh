-- إعدادات العيادة (الاسم، الشعار، الدوام، العملة، بيانات المستندات) تصبح على مستوى العيادة لا المستخدم.
-- قبل هذا الترحيل كانت في user_settings: كل عضو يملؤها بنفسه، وتبديل العيادة النشطة لا يبدّلها.
-- الآن: صف واحد لكل عيادة (clinic_id, 'main') يراه كل الأعضاء، ويكتبه المالك والطبيب فقط.
-- لا يغيّر user_settings (تبقى فيه الإعدادات الشخصية: الصلاة، الواجهة، اسم الطبيب...).
-- آمن للتشغيل أكثر من مرة. يتطلب 0013 و0014. نفّذه قبل إصدار نسخة التطبيق التي تقرأ clinic_settings.

-- ───────────── 1) الجدول ─────────────
create table if not exists public.clinic_settings (
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  id text not null default 'main',
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (clinic_id, id)
);
create index if not exists clinic_settings_clinic_updated_idx on public.clinic_settings (clinic_id, updated_at);
alter table public.clinic_settings enable row level security;

-- ───────────── 2) المشغّل: طابع الوقت والكاتب + قائمة بيضاء للمفاتيح ─────────────
-- القائمة البيضاء للمفاتيح (مصدرها الوحيد هنا) يجب أن تطابق CLINIC_SETTING_KEYS في src/lib/clinicSettings.ts.
-- أي مفتاح آخر يُحذف عند الكتابة (يمنع حشر بيانات شخصية أو ضخمة في صف مشترك).
create or replace function private.clinic_setting_keys() returns text[]
language sql immutable set search_path to '' as $$
  select array['clinicName','clinicLogo','clinicPhone','clinicAddress','clinicLicense','clinicSpecialty',
               'clinicStamp','docLang','currency','usdRate','workDays','workFrom','workTo']::text[]
$$;
revoke all on function private.clinic_setting_keys() from public, anon;
grant execute on function private.clinic_setting_keys() to authenticated;

create or replace function private.stamp_clinic_settings() returns trigger
language plpgsql security definer set search_path to '' as $$
declare allowed text[] := private.clinic_setting_keys();
begin
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  new.id := 'main';
  new.data := coalesce(
    (select jsonb_object_agg(e.key, e.value) from jsonb_each(coalesce(new.data, '{}'::jsonb)) e where e.key = any(allowed)),
    '{}'::jsonb);
  return new;
end;
$$;
revoke all on function private.stamp_clinic_settings() from public, anon, authenticated;

drop trigger if exists clinic_settings_stamp on public.clinic_settings;
create trigger clinic_settings_stamp before insert or update on public.clinic_settings
  for each row execute function private.stamp_clinic_settings();

-- ───────────── 3) الصلاحيات: المالك والطبيب يكتبان، السكرتارية والمساعد يقرآن فقط ─────────────
-- نسخة كاملة من private.clinic_can (0014) مع إضافة clinic_settings. يجب أن تطابق src/lib/permissions.ts.
create or replace function private.clinic_can(cid uuid, tbl text, write boolean) returns boolean
language plpgsql stable security definer set search_path to '' as $$
declare r text := private.clinic_role(cid);
begin
  if r is null then return false; end if;
  if r in ('owner','doctor') then return true; end if;
  if r = 'secretary' then
    if tbl in ('clinic_patients','clinic_appointments','clinic_sessions','clinic_payments','clinic_waitlist',
               'clinic_lab_orders','clinic_invoices','clinic_install_plans','clinic_inventory','clinic_stock_moves') then
      return true;
    end if;
    if tbl in ('clinic_price_list','clinic_packages','clinic_treatment_plans','clinic_expenses','clinic_drugs','clinic_settings') then
      return not write;
    end if;
    return false;
  end if;
  if r = 'assistant' then
    return (not write) and tbl in ('clinic_patients','clinic_appointments','clinic_waitlist','clinic_lab_orders',
                                   'clinic_inventory','clinic_stock_moves','clinic_sterilization','clinic_drugs','clinic_price_list',
                                   'clinic_settings');
  end if;
  return false;
end;
$$;

-- ───────────── 4) السياسات (لا حذف: الصف وحيد ويُعدَّل فقط) ─────────────
drop policy if exists clinic_settings_member_select on public.clinic_settings;
drop policy if exists clinic_settings_member_insert on public.clinic_settings;
drop policy if exists clinic_settings_member_update on public.clinic_settings;
create policy clinic_settings_member_select on public.clinic_settings for select to authenticated
  using (private.clinic_can(clinic_id, 'clinic_settings', false));
create policy clinic_settings_member_insert on public.clinic_settings for insert to authenticated
  with check (private.clinic_can(clinic_id, 'clinic_settings', true));
create policy clinic_settings_member_update on public.clinic_settings for update to authenticated
  using (private.clinic_can(clinic_id, 'clinic_settings', true))
  with check (private.clinic_can(clinic_id, 'clinic_settings', true));
revoke all on table public.clinic_settings from anon;

-- ───────────── 5) كل عيادة جديدة تُنشأ ومعها صف إعدادات فارغ ─────────────
-- (يمنع عضوًا منضمًّا مبكرًا من إنشاء الصف بقيم افتراضية فتتغلّب على قيم المالك في أول مزامنة)
create or replace function public.create_clinic(clinic_name text default 'العيادة') returns uuid
language plpgsql security definer set search_path to '' as $$
declare cid uuid; uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated'; end if;
  insert into public.clinics (name, owner_id) values (coalesce(nullif(trim(clinic_name), ''), 'العيادة'), uid) returning id into cid;
  insert into public.clinic_members (clinic_id, user_id, role) values (cid, uid, 'owner');
  insert into public.clinic_settings (clinic_id, id, data) values (cid, 'main', '{}'::jsonb) on conflict (clinic_id, id) do nothing;
  return cid;
end;
$$;

create or replace function public.on_profile_create_clinic() returns trigger
language plpgsql security definer set search_path to '' as $$
declare cid uuid;
begin
  if not exists (select 1 from public.clinics where owner_id = new.id) then
    insert into public.clinics (name, owner_id) values (coalesce(nullif(new.display_name, ''), 'العيادة'), new.id) returning id into cid;
    insert into public.clinic_members (clinic_id, user_id, role) values (cid, new.id, 'owner');
    insert into public.clinic_settings (clinic_id, id, data) values (cid, 'main', '{}'::jsonb) on conflict (clinic_id, id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.on_profile_create_clinic() from public, anon, authenticated;
revoke all on function public.create_clinic(text) from public, anon;
grant execute on function public.create_clinic(text) to authenticated;

-- ───────────── 6) ترحيل البيانات الحالية: من إعدادات المالك الشخصية إلى صف عيادته ─────────────
-- العيادات الموجودة تأخذ قيم مالكها (هو من أدخلها أصلًا). عيادة بلا إعدادات مالك تأخذ صفًا فارغًا.
do $$
begin
  if to_regclass('public.user_settings') is not null then
    insert into public.clinic_settings (clinic_id, id, data)
    select c.id, 'main',
           coalesce((select jsonb_object_agg(e.key, e.value)
                     from jsonb_each(coalesce(us.data, '{}'::jsonb)) e
                     where e.key = any(private.clinic_setting_keys())), '{}'::jsonb)
    from public.clinics c
    left join public.user_settings us on us.user_id = c.owner_id and us.id = 'main' and coalesce(us.deleted, false) = false
    on conflict (clinic_id, id) do nothing;
  else
    insert into public.clinic_settings (clinic_id, id, data)
    select c.id, 'main', '{}'::jsonb from public.clinics c
    on conflict (clinic_id, id) do nothing;
  end if;
end $$;
