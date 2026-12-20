-- المرحلة 2 من تعدد المستخدمين (قاعدة البيانات):
--  1) المفتاح الأساسي لجداول العيادة يصبح (clinic_id, id) فيشترك الأعضاء في سجل واحد. يبقى فهرس فريد على (user_id, id)
--     لتعمل نسخة التطبيق القديمة (upsert onConflict user_id,id) إلى أن تُحدَّث؛ يمكن حذفه لاحقًا.
--  2) حذف سياسات «صاحب الصف» القديمة: الوصول لأعضاء العيادة فقط (فالعضو المُزال لا يرى شيئًا).
--  3) نقل الدوال المساعدة إلى مخطط private (غير مكشوف عبر الـAPI)، وبقاء دوال الإدارة العامة (RPC) فقط.
--  4) دالة clinic_member_list لشاشة الأعضاء.
-- آمن للتشغيل أكثر من مرة. يتطلب 0013.

create schema if not exists private;
grant usage on schema private to authenticated;

-- ───────────── 3) نقل المساعدات ─────────────
do $$
declare r record;
begin
  for r in select p.oid::regprocedure::text as sig, p.proname
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('is_clinic_member','clinic_role','personal_clinic','clinic_can','fill_clinic_scope')
  loop
    execute format('alter function %s set schema private', r.sig);
  end loop;
end $$;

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
    if tbl in ('clinic_price_list','clinic_packages','clinic_treatment_plans','clinic_expenses','clinic_drugs') then
      return not write;
    end if;
    return false;
  end if;
  if r = 'assistant' then
    return (not write) and tbl in ('clinic_patients','clinic_appointments','clinic_waitlist','clinic_lab_orders',
                                   'clinic_inventory','clinic_stock_moves','clinic_sterilization','clinic_drugs','clinic_price_list');
  end if;
  return false;
end;
$$;

create or replace function private.fill_clinic_scope() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  if new.clinic_id is null or not private.clinic_can(new.clinic_id, tg_table_name::text, true) then
    new.clinic_id := private.personal_clinic(new.user_id);
  end if;
  new.updated_by := (select auth.uid());
  return new;
end;
$$;
revoke all on function private.fill_clinic_scope() from public, anon, authenticated;

create or replace function public.create_invite(cid uuid, member_role text, valid_days int default 7) returns text
language plpgsql security definer set search_path to '' as $$
declare c text;
begin
  if private.clinic_role(cid) is distinct from 'owner' then raise exception 'owner only'; end if;
  if member_role not in ('doctor','secretary','assistant') then raise exception 'bad role'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.clinic_invites (code, clinic_id, role, created_by, expires_at)
  values (c, cid, member_role, (select auth.uid()), now() + make_interval(days => greatest(1, least(valid_days, 30))));
  return c;
end;
$$;

create or replace function public.remove_member(cid uuid, target uuid) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if private.clinic_role(cid) is distinct from 'owner' and target <> (select auth.uid()) then raise exception 'owner only'; end if;
  if exists (select 1 from public.clinic_members where clinic_id = cid and user_id = target and role = 'owner') then
    raise exception 'cannot remove the owner';
  end if;
  delete from public.clinic_members where clinic_id = cid and user_id = target;
end;
$$;

-- أعضاء العيادة بأسمائهم (البريد للمالك فقط)
create or replace function public.clinic_member_list(cid uuid)
returns table (member_uid uuid, member_role text, display_name text, email text)
language plpgsql stable security definer set search_path to '' as $$
begin
  if not private.is_clinic_member(cid) then raise exception 'not a member'; end if;
  return query
    select m.user_id, m.role, p.display_name,
           case when private.clinic_role(cid) = 'owner' then u.email::text else null end
    from public.clinic_members m
    left join public.profiles p on p.id = m.user_id
    left join auth.users u on u.id = m.user_id
    where m.clinic_id = cid
    order by m.created_at;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['create_invite(uuid,text,int)','remove_member(uuid,uuid)','clinic_member_list(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ───────────── 1 و 2) المفتاح الأساسي والسياسات ─────────────
do $$
declare t text; pk text;
begin
  foreach t in array array[
    'clinic_patients','clinic_appointments','clinic_sessions','clinic_payments','clinic_drugs','clinic_prescriptions',
    'clinic_inventory','clinic_stock_moves','clinic_treatment_plans','clinic_expenses','clinic_price_list','clinic_packages',
    'clinic_waitlist','clinic_sterilization','clinic_ortho_cases','clinic_consents','clinic_install_plans','clinic_lab_orders',
    'clinic_perio_charts','clinic_dental_exams','clinic_invoices'
  ] loop
    if to_regclass('public.' || t) is null then continue; end if;

    -- clinic_id إلزامي (عُبّئ في 0013 والمشغّل يملؤه دائمًا)
    execute format('alter table public.%I alter column clinic_id set not null', t);

    -- نستبدل المفتاح الأساسي فقط إن لم يكن (clinic_id, id) بعد
    select c.conname into pk from pg_constraint c
      where c.conrelid = ('public.' || t)::regclass and c.contype = 'p'
        and (select array_agg(a.attname::text order by a.attname) from unnest(c.conkey) k join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k) <> array['clinic_id','id'];
    if pk is not null then
      execute format('alter table public.%I drop constraint %I', t, pk);
      execute format('alter table public.%I add primary key (clinic_id, id)', t);
    end if;
    execute format('create unique index if not exists %I on public.%I (user_id, id)', t || '_user_id_uidx', t);

    -- حذف سياسات «صاحب الصف» (تنتهي بـ _own) وإبقاء سياسات الأعضاء
    for pk in select policyname from pg_policies where schemaname = 'public' and tablename = t and policyname like '%\_own' loop
      execute format('drop policy %I on public.%I', pk, t);
    end loop;
  end loop;
end $$;
