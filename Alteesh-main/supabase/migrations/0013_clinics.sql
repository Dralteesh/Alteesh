-- المرحلة 1 من تعدد المستخدمين: العيادة هي الوحدة المالكة للبيانات.
-- الطبيب المستقل = عيادة بعضو واحد (owner). عيادة بموظفين = عدة أعضاء بأدوار.
-- متوافق عكسيًا: التطبيق الحالي يبقى يكتب (user_id, id) ولا يتأثر؛ المشغّلات تملأ clinic_id تلقائيًا.
-- جداول المخطِّط الشخصي (planner_*, countdowns, user_*) لا تتغيّر وتبقى لكل مستخدم.
-- آمن للتشغيل أكثر من مرة. راجع الملف قبل التنفيذ؛ ولا تنفّذه قبل أخذ نسخة احتياطية من قاعدة البيانات.

-- ───────────── 1) الجداول ─────────────
create table if not exists public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'العيادة',
  owner_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
alter table public.clinics enable row level security;

create table if not exists public.clinic_members (
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','doctor','secretary','assistant')),
  created_at timestamptz not null default now(),
  primary key (clinic_id, user_id)
);
create index if not exists clinic_members_user_idx on public.clinic_members (user_id);
alter table public.clinic_members enable row level security;

create table if not exists public.clinic_invites (
  code text primary key,
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  role text not null check (role in ('doctor','secretary','assistant')),
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  used_by uuid references auth.users(id),
  used_at timestamptz
);
alter table public.clinic_invites enable row level security;

-- ───────────── 2) دوال مساعدة (security definer لتفادي تكرار RLS) ─────────────
create or replace function public.is_clinic_member(cid uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.clinic_members m where m.clinic_id = cid and m.user_id = (select auth.uid()));
$$;

create or replace function public.clinic_role(cid uuid) returns text
language sql stable security definer set search_path to '' as $$
  select m.role from public.clinic_members m where m.clinic_id = cid and m.user_id = (select auth.uid());
$$;

-- عيادة المستخدم الشخصية (التي يملكها)
create or replace function public.personal_clinic(uid uuid) returns uuid
language sql stable security definer set search_path to '' as $$
  select c.id from public.clinics c where c.owner_id = uid order by c.created_at limit 1;
$$;

/* مصفوفة الصلاحيات (نفس الجدول في MULTIUSER-AR.md):
   owner/doctor: كل شيء.
   secretary: قراءة وكتابة البيانات التشغيلية، وقراءة المالية؛ لا تصل إلى البيانات الطبية.
   assistant: قراءة التشغيلية فقط. */
create or replace function public.clinic_can(cid uuid, tbl text, write boolean) returns boolean
language plpgsql stable security definer set search_path to '' as $$
declare r text := public.clinic_role(cid);
begin
  if r is null then return false; end if;
  if r in ('owner','doctor') then return true; end if;
  if r = 'secretary' then
    if tbl in ('clinic_patients','clinic_appointments','clinic_sessions','clinic_payments','clinic_waitlist',
               'clinic_lab_orders','clinic_invoices','clinic_install_plans','clinic_inventory','clinic_stock_moves') then
      return true;
    end if;
    if tbl in ('clinic_price_list','clinic_packages','clinic_treatment_plans','clinic_expenses','clinic_drugs') then
      return not write;
    end if;
    return false; -- طبي: perio, exams, prescriptions, ortho, consents, sterilization
  end if;
  if r = 'assistant' then
    return (not write) and tbl in ('clinic_patients','clinic_appointments','clinic_waitlist','clinic_lab_orders',
                                   'clinic_inventory','clinic_stock_moves','clinic_sterilization','clinic_drugs','clinic_price_list');
  end if;
  return false;
end;
$$;

-- ───────────── 3) دوال الإدارة (تُستدعى من التطبيق) ─────────────
create or replace function public.create_clinic(clinic_name text default 'العيادة') returns uuid
language plpgsql security definer set search_path to '' as $$
declare cid uuid; uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated'; end if;
  insert into public.clinics (name, owner_id) values (coalesce(nullif(trim(clinic_name), ''), 'العيادة'), uid) returning id into cid;
  insert into public.clinic_members (clinic_id, user_id, role) values (cid, uid, 'owner');
  return cid;
end;
$$;

create or replace function public.create_invite(cid uuid, member_role text, valid_days int default 7) returns text
language plpgsql security definer set search_path to '' as $$
declare c text;
begin
  if public.clinic_role(cid) is distinct from 'owner' then raise exception 'owner only'; end if;
  if member_role not in ('doctor','secretary','assistant') then raise exception 'bad role'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.clinic_invites (code, clinic_id, role, created_by, expires_at)
  values (c, cid, member_role, (select auth.uid()), now() + make_interval(days => greatest(1, least(valid_days, 30))));
  return c;
end;
$$;

create or replace function public.join_clinic(invite_code text) returns uuid
language plpgsql security definer set search_path to '' as $$
declare inv public.clinic_invites; uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated'; end if;
  select * into inv from public.clinic_invites where code = upper(trim(invite_code)) for update;
  if not found or inv.used_at is not null or inv.expires_at < now() then raise exception 'invalid or expired invite'; end if;
  insert into public.clinic_members (clinic_id, user_id, role) values (inv.clinic_id, uid, inv.role)
  on conflict (clinic_id, user_id) do nothing;
  update public.clinic_invites set used_by = uid, used_at = now() where code = inv.code;
  return inv.clinic_id;
end;
$$;

create or replace function public.remove_member(cid uuid, target uuid) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if public.clinic_role(cid) is distinct from 'owner' and target <> (select auth.uid()) then raise exception 'owner only'; end if;
  if exists (select 1 from public.clinic_members where clinic_id = cid and user_id = target and role = 'owner') then
    raise exception 'cannot remove the owner';
  end if;
  delete from public.clinic_members where clinic_id = cid and user_id = target;
end;
$$;

-- الدوال للمستخدمين المسجّلين فقط
do $$
declare f text;
begin
  foreach f in array array[
    'is_clinic_member(uuid)','clinic_role(uuid)','personal_clinic(uuid)','clinic_can(uuid,text,boolean)',
    'create_clinic(text)','create_invite(uuid,text,int)','join_clinic(text)','remove_member(uuid,uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ───────────── 4) سياسات الجداول الجديدة ─────────────
drop policy if exists clinics_select_member on public.clinics;
drop policy if exists clinics_update_owner on public.clinics;
create policy clinics_select_member on public.clinics for select to authenticated using (public.is_clinic_member(id));
create policy clinics_update_owner on public.clinics for update to authenticated
  using (public.clinic_role(id) = 'owner') with check (public.clinic_role(id) = 'owner');

drop policy if exists members_select on public.clinic_members;
create policy members_select on public.clinic_members for select to authenticated using (public.is_clinic_member(clinic_id));
-- الإضافة والحذف عبر الدوال فقط (create_clinic / join_clinic / remove_member): لا سياسة كتابة مباشرة

drop policy if exists invites_select_owner on public.clinic_invites;
create policy invites_select_owner on public.clinic_invites for select to authenticated using (public.clinic_role(clinic_id) = 'owner');
revoke all on table public.clinics, public.clinic_members, public.clinic_invites from anon;

-- ───────────── 5) عيادة شخصية لكل مستخدم موجود ولكل مستخدم جديد ─────────────
insert into public.clinics (name, owner_id)
select coalesce(nullif(p.display_name, ''), 'العيادة'), p.id
from public.profiles p
where not exists (select 1 from public.clinics c where c.owner_id = p.id);

insert into public.clinic_members (clinic_id, user_id, role)
select c.id, c.owner_id, 'owner' from public.clinics c
on conflict (clinic_id, user_id) do nothing;

create or replace function public.on_profile_create_clinic() returns trigger
language plpgsql security definer set search_path to '' as $$
declare cid uuid;
begin
  if not exists (select 1 from public.clinics where owner_id = new.id) then
    insert into public.clinics (name, owner_id) values (coalesce(nullif(new.display_name, ''), 'العيادة'), new.id) returning id into cid;
    insert into public.clinic_members (clinic_id, user_id, role) values (cid, new.id, 'owner');
  end if;
  return new;
end;
$$;
revoke all on function public.on_profile_create_clinic() from public, anon, authenticated;
drop trigger if exists profiles_create_clinic on public.profiles;
create trigger profiles_create_clinic after insert on public.profiles for each row execute function public.on_profile_create_clinic();

-- ───────────── 6) جداول العيادة: clinic_id + updated_by + سياسات الأعضاء ─────────────
create or replace function public.fill_clinic_scope() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  -- لا يُقبل clinic_id إلا إن كان للكاتب حق الكتابة فيه (وإلا يُعاد إلى عيادته الشخصية):
  -- يمنع مستخدمًا من حقن صفوف في عيادة غيره عبر سياسة «صاحب الصف» القديمة
  if new.clinic_id is null or not public.clinic_can(new.clinic_id, tg_table_name::text, true) then
    new.clinic_id := public.personal_clinic(new.user_id);
  end if;
  new.updated_by := (select auth.uid());
  return new;
end;
$$;
revoke all on function public.fill_clinic_scope() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'clinic_patients','clinic_appointments','clinic_sessions','clinic_payments','clinic_drugs','clinic_prescriptions',
    'clinic_inventory','clinic_stock_moves','clinic_treatment_plans','clinic_expenses','clinic_price_list','clinic_packages',
    'clinic_waitlist','clinic_sterilization','clinic_ortho_cases','clinic_consents','clinic_install_plans','clinic_lab_orders',
    'clinic_perio_charts','clinic_dental_exams','clinic_invoices'
  ] loop
    -- الجدول قد لا يكون موجودًا إن لم تُنفَّذ ترحيلاته: نتخطاه
    if to_regclass('public.' || t) is null then continue; end if;

    execute format('alter table public.%I add column if not exists clinic_id uuid references public.clinics(id) on delete cascade', t);
    execute format('alter table public.%I add column if not exists updated_by uuid', t);
    execute format('update public.%I x set clinic_id = public.personal_clinic(x.user_id) where x.clinic_id is null', t);
    execute format('create index if not exists %I on public.%I (clinic_id, updated_at)', t || '_clinic_updated_idx', t);

    execute format('drop trigger if exists %I on public.%I', t || '_scope', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.fill_clinic_scope()', t || '_scope', t);

    -- سياسات الأعضاء تُضاف إلى سياسات «صاحب الصف» الحالية (permissive = OR) فلا يتأثر التطبيق الحالي
    execute format('drop policy if exists %I on public.%I', t || '_member_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_member_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_member_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_member_delete', t);
    execute format('create policy %I on public.%I for select to authenticated using (clinic_id is not null and public.clinic_can(clinic_id, %L, false))', t || '_member_select', t, t);
    execute format('create policy %I on public.%I for insert to authenticated with check (clinic_id is not null and public.clinic_can(clinic_id, %L, true))', t || '_member_insert', t, t);
    execute format('create policy %I on public.%I for update to authenticated using (clinic_id is not null and public.clinic_can(clinic_id, %L, true)) with check (clinic_id is not null and public.clinic_can(clinic_id, %L, true))', t || '_member_update', t, t, t);
    execute format('create policy %I on public.%I for delete to authenticated using (clinic_id is not null and public.clinic_can(clinic_id, %L, true))', t || '_member_delete', t, t);
  end loop;
end $$;

-- ملاحظة (المرحلة 2): المفتاح الأساسي ما زال (user_id, id). عند تحويل التطبيق إلى clinic_id
-- سيصبح (clinic_id, id) وتُحذف سياسات «صاحب الصف». لا تُغيّره قبل ذلك.
