-- صلاحيات قابلة للتعديل لكل عضو + دور «ممرضة».
-- الأدوار تبقى قوالب افتراضية (private.role_template)، وللمالك أن يخصّص لكل عضو «مجالًا» بمستوى 0 (لا) / 1 (يرى) / 2 (يعدّل)
-- في الجدول clinic_member_grants (التخصيص يتقدّم على قالب الدور). المالك دائمًا كل شيء ولا يُخصَّص.
-- لا تتغيّر صلاحيات الأدوار الحالية (مالك/طبيب/سكرتارية/مساعد) ما لم يُخصَّص عضو: القوالب نسخة حرفية من منطق 0017.
-- ثوابت لا تُفتح لأحد غير المالك لأنها دوال RPC للمالك فقط أصلًا: الأعضاء والدعوات والتخصيص وسجل التدقيق وإعادة التسمية.
-- المجالات (المصدر الوحيد هنا) يجب أن تطابق AREAS وROLE_TEMPLATE في src/lib/permissions.ts؛ يفحصه scripts/test-permissions.ts.
-- إزالة العضو تحذف تخصيصه تلقائيًا (مفتاح أجنبي cascade). آمن للتشغيل أكثر من مرة. يتطلب 0013 و0014 و0017 و0020.

-- ───────────── 1) دور «ممرضة» في الأعضاء والدعوات ─────────────
do $$
declare c record;
begin
  for c in
    select con.conrelid::regclass::text as tbl, con.conname
    from pg_constraint con
    where con.contype = 'c'
      and con.conrelid in ('public.clinic_members'::regclass, 'public.clinic_invites'::regclass)
      and pg_get_constraintdef(con.oid) ilike '%role%'
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $$;
alter table public.clinic_members add constraint clinic_members_role_check
  check (role in ('owner','doctor','secretary','assistant','nurse'));
alter table public.clinic_invites add constraint clinic_invites_role_check
  check (role in ('doctor','secretary','assistant','nurse'));

-- تخصيص مسبق يحمله رمز الدعوة (يُنسخ إلى العضو عند الانضمام)
alter table public.clinic_invites add column if not exists grants jsonb not null default '{}'::jsonb;

-- ───────────── 2) المجالات والقوالب ─────────────
create or replace function private.perm_areas() returns text[]
language sql immutable set search_path to '' as $$
  select array['patients','appointments','sessions','payments','plans','prices','expenses','lab','inventory',
               'drugs','rx','medical','consents','sterilization','settings','analytics']::text[]
$$;

-- الجدول ← المجال. جدول غير معروف = null (المالك والطبيب فقط)
create or replace function private.perm_area(tbl text) returns text
language sql immutable set search_path to '' as $$
  select case tbl
    when 'clinic_patients' then 'patients'
    when 'clinic_appointments' then 'appointments'
    when 'clinic_waitlist' then 'appointments'
    when 'clinic_sessions' then 'sessions'
    when 'clinic_payments' then 'payments'
    when 'clinic_invoices' then 'payments'
    when 'clinic_install_plans' then 'payments'
    when 'clinic_treatment_plans' then 'plans'
    when 'clinic_packages' then 'plans'
    when 'clinic_price_list' then 'prices'
    when 'clinic_expenses' then 'expenses'
    when 'clinic_lab_orders' then 'lab'
    when 'clinic_inventory' then 'inventory'
    when 'clinic_stock_moves' then 'inventory'
    when 'clinic_drugs' then 'drugs'
    when 'clinic_prescriptions' then 'rx'
    when 'clinic_perio_charts' then 'medical'
    when 'clinic_dental_exams' then 'medical'
    when 'clinic_ortho_cases' then 'medical'
    when 'clinic_consents' then 'consents'
    when 'clinic_sterilization' then 'sterilization'
    when 'clinic_settings' then 'settings'
    when '@analytics' then 'analytics'
    else null
  end
$$;

-- قالب كل دور: مجال ← مستوى (0 لا، 1 يرى، 2 يعدّل). مجال غائب = 0
create or replace function private.role_template(r text) returns jsonb
language sql immutable set search_path to '' as $$
  select case r
    when 'doctor' then
      '{"patients":2,"appointments":2,"sessions":2,"payments":2,"plans":2,"prices":2,"expenses":2,"lab":2,"inventory":2,"drugs":2,"rx":2,"medical":2,"consents":2,"sterilization":2,"settings":2,"analytics":2}'::jsonb
    when 'secretary' then
      '{"patients":2,"appointments":2,"sessions":2,"payments":2,"plans":1,"prices":1,"expenses":1,"lab":2,"inventory":2,"drugs":1,"rx":0,"medical":0,"consents":0,"sterilization":0,"settings":1,"analytics":0}'::jsonb
    when 'assistant' then
      '{"patients":1,"appointments":1,"sessions":0,"payments":0,"plans":0,"prices":1,"expenses":0,"lab":1,"inventory":1,"drugs":1,"rx":0,"medical":0,"consents":0,"sterilization":1,"settings":1,"analytics":0}'::jsonb
    when 'nurse' then
      '{"patients":2,"appointments":1,"sessions":2,"payments":0,"plans":1,"prices":1,"expenses":0,"lab":1,"inventory":2,"drugs":1,"rx":1,"medical":2,"consents":1,"sterilization":2,"settings":1,"analytics":0}'::jsonb
    else '{}'::jsonb
  end
$$;

-- يتحقق من شكل التخصيص: كائن مفاتيحه مجالات معروفة وقيمه 0/1/2
create or replace function private.clean_grants(g jsonb) returns jsonb
language plpgsql stable set search_path to '' as $$
begin
  if g is null then return '{}'::jsonb; end if;
  if jsonb_typeof(g) <> 'object' then raise exception 'bad grants'; end if;
  if exists (
    select 1 from jsonb_each(g) e
    where e.key <> all (private.perm_areas()) or jsonb_typeof(e.value) <> 'number' or e.value::text not in ('0','1','2')
  ) then raise exception 'bad grants'; end if;
  return g;
end;
$$;
revoke all on function private.perm_areas(), private.perm_area(text), private.role_template(text), private.clean_grants(jsonb) from public, anon, authenticated;

-- ───────────── 3) جدول التخصيصات ─────────────
create table if not exists public.clinic_member_grants (
  clinic_id uuid not null,
  user_id uuid not null,
  grants jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (clinic_id, user_id),
  foreign key (clinic_id, user_id) references public.clinic_members (clinic_id, user_id) on delete cascade
);
alter table public.clinic_member_grants enable row level security;
drop policy if exists member_grants_select on public.clinic_member_grants;
create policy member_grants_select on public.clinic_member_grants for select to authenticated
  using (user_id = (select auth.uid()) or private.clinic_role(clinic_id) = 'owner');
-- الكتابة عبر set_member_grants / create_invite / join_clinic فقط
revoke all on table public.clinic_member_grants from anon, authenticated;
grant select on table public.clinic_member_grants to authenticated;

-- ───────────── 4) clinic_can الجديدة (نفس التوقيع) ─────────────
create or replace function private.clinic_can(cid uuid, tbl text, write boolean) returns boolean
language plpgsql stable security definer set search_path to '' as $$
declare r text; g jsonb; a text; lvl int;
begin
  select m.role, mg.grants into r, g
  from public.clinic_members m
  left join public.clinic_member_grants mg on mg.clinic_id = m.clinic_id and mg.user_id = m.user_id
  where m.clinic_id = cid and m.user_id = (select auth.uid());
  if r is null then return false; end if;
  if r = 'owner' then return true; end if;
  a := private.perm_area(tbl);
  if a is null then return r = 'doctor'; end if; -- جدول خارج المجالات: الطبيب فقط (كما كان)
  lvl := coalesce((g ->> a)::int, (private.role_template(r) ->> a)::int, 0);
  return lvl >= case when write then 2 else 1 end;
end;
$$;

-- ───────────── 5) دوال الإدارة (للمالك فقط) ─────────────
create or replace function public.set_member_grants(cid uuid, target uuid, member_grants jsonb) returns void
language plpgsql security definer set search_path to '' as $$
declare r text; g jsonb;
begin
  if private.clinic_role(cid) is distinct from 'owner' then raise exception 'owner only'; end if;
  select m.role into r from public.clinic_members m where m.clinic_id = cid and m.user_id = target;
  if r is null then raise exception 'not a member'; end if;
  if r = 'owner' then raise exception 'cannot edit the owner'; end if;
  g := private.clean_grants(member_grants);
  if g = '{}'::jsonb then
    delete from public.clinic_member_grants where clinic_id = cid and user_id = target;
  else
    insert into public.clinic_member_grants as x (clinic_id, user_id, grants, updated_by)
    values (cid, target, g, (select auth.uid()))
    on conflict (clinic_id, user_id) do update set grants = excluded.grants, updated_at = now(), updated_by = excluded.updated_by;
  end if;
end;
$$;

drop function if exists public.create_invite(uuid, text, int);
create or replace function public.create_invite(cid uuid, member_role text, valid_days int default 7, member_grants jsonb default '{}'::jsonb) returns text
language plpgsql security definer set search_path to '' as $$
declare c text; g jsonb;
begin
  if private.clinic_role(cid) is distinct from 'owner' then raise exception 'owner only'; end if;
  if member_role not in ('doctor','secretary','assistant','nurse') then raise exception 'bad role'; end if;
  g := private.clean_grants(member_grants);
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.clinic_invites (code, clinic_id, role, created_by, expires_at, grants)
  values (c, cid, member_role, (select auth.uid()), now() + make_interval(days => greatest(1, least(valid_days, 30))), g);
  return c;
end;
$$;

create or replace function public.join_clinic(invite_code text) returns uuid
language plpgsql security definer set search_path to '' as $$
declare inv public.clinic_invites; uid uuid := (select auth.uid()); n int;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  select * into inv from public.clinic_invites where code = upper(trim(invite_code)) for update;
  if not found or inv.used_at is not null or inv.expires_at < now() then raise exception 'invalid or expired invite'; end if;
  insert into public.clinic_members (clinic_id, user_id, role) values (inv.clinic_id, uid, inv.role)
  on conflict (clinic_id, user_id) do nothing;
  get diagnostics n = row_count;
  -- التخصيص المسبق يُنسخ للعضو الجديد فقط (من كان عضوًا أصلًا لا يُمسّ تخصيصه)
  if n = 1 and inv.grants <> '{}'::jsonb then
    insert into public.clinic_member_grants (clinic_id, user_id, grants, updated_by)
    values (inv.clinic_id, uid, inv.grants, inv.created_by)
    on conflict (clinic_id, user_id) do nothing;
  end if;
  update public.clinic_invites set used_by = uid, used_at = now() where code = inv.code;
  return inv.clinic_id;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['set_member_grants(uuid,uuid,jsonb)','create_invite(uuid,text,int,jsonb)','join_clinic(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ───────────── 6) التدقيق: تغيير التخصيص يُسجَّل (بلا محتواه) ─────────────
create or replace function private.audit_member_grants() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  if (select auth.uid()) is null then return new; end if;
  if tg_op = 'UPDATE' and new.grants is not distinct from old.grants then return new; end if;
  insert into public.clinic_audit (clinic_id, user_id, table_name, item_id, action, label)
  values (new.clinic_id, (select auth.uid()), 'clinic_member_grants', new.user_id::text,
          case when tg_op = 'INSERT' then 'create' else 'update' end, null);
  return new;
end;
$$;
revoke all on function private.audit_member_grants() from public, anon, authenticated;
drop trigger if exists clinic_member_grants_audit on public.clinic_member_grants;
create trigger clinic_member_grants_audit after insert or update on public.clinic_member_grants
  for each row execute function private.audit_member_grants();
