-- 0024 (B16): طلب حذف الحساب. المالك ينقل عيادته لطبيب فيها، وإلا تُؤرشف (قراءة فقط) 120 يومًا ثم تُحذف.
-- ⚠ دالة الحذف النهائي تحذف بيانات فعليًا. يحذف السياسات بالاسم ثم ينشئها. آمن لإعادة التشغيل.
create schema if not exists private;
alter table public.clinics add column if not exists archived_at timestamptz;

create table if not exists private.account_deletions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(),
  purge_at timestamptz not null default now() + interval '120 days'
);

-- ينقل «كاتب» الصفوف إلى مالك العيادة، وإلا حُذفت معه عند حذف حسابه (user_id on delete cascade)
create or replace function private.reassign_rows(cid uuid, old_uid uuid, new_uid uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare t text; sub text := coalesce(current_setting('request.jwt.claim.sub', true), '');
begin
  -- بهوية المالك الحالي كي لا ينقل مشغّل النطاق الصف إلى عيادة أخرى
  perform set_config('request.jwt.claim.sub', (select owner_id from public.clinics where id = cid)::text, true);
  for t in select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name in ('clinic_id', 'user_id') and c.table_name like 'clinic\_%'
      and c.table_name not in ('clinic_members', 'clinic_member_grants')
    group by c.table_name having count(*) = 2
  loop
    execute format('update public.%I set user_id = $1 where clinic_id = $2 and user_id = $3', t) using new_uid, cid, old_uid;
  end loop;
  perform set_config('request.jwt.claim.sub', sub, true);
end $$;

create or replace function public.request_account_deletion(transfer_to uuid default null) returns timestamptz
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); c record; due timestamptz; moved int := 0;
begin
  if me is null then raise exception 'not signed in'; end if;
  -- عياداتي: تنتقل إلى الطبيب المختار إن كان عضوًا فيها، وإلا تُؤرشف
  for c in select id from public.clinics where owner_id = me loop
    if exists (select 1 from public.clinic_members m where m.clinic_id = c.id and m.user_id = transfer_to and m.user_id <> me and m.role = 'doctor') then
      perform private.reassign_rows(c.id, me, transfer_to);
      update public.clinics set owner_id = transfer_to where id = c.id;
      delete from public.clinic_member_grants where clinic_id = c.id and user_id = transfer_to;
      update public.clinic_members set role = 'owner' where clinic_id = c.id and user_id = transfer_to;
      delete from public.clinic_members where clinic_id = c.id and user_id = me;
      moved := moved + 1;
    else
      update public.clinics set archived_at = coalesce(archived_at, now()) where id = c.id;
    end if;
  end loop;
  if transfer_to is not null and moved = 0 then raise exception 'transfer target must be a doctor member'; end if;
  -- عيادات غيري: أغادرها وتبقى سجلاتها لمالكها
  for c in select k.id, k.owner_id from public.clinics k join public.clinic_members m on m.clinic_id = k.id where m.user_id = me and k.owner_id <> me loop
    perform private.reassign_rows(c.id, me, c.owner_id);
    delete from public.clinic_members where clinic_id = c.id and user_id = me;
  end loop;
  insert into private.account_deletions(user_id) values (me) on conflict (user_id) do nothing;
  select purge_at into due from private.account_deletions where user_id = me;
  return due;
end $$;

-- التراجع خلال المهلة: يعيد العيادات المؤرشفة. ما نُقل لطبيب آخر لا يعود.
create or replace function public.cancel_account_deletion() returns void
language plpgsql security definer set search_path to '' as $$
begin
  delete from private.account_deletions where user_id = auth.uid();
  update public.clinics set archived_at = null where owner_id = auth.uid();
end $$;

create or replace function public.account_deletion_due() returns timestamptz
language sql security definer set search_path to '' as $$
  select purge_at from private.account_deletions where user_id = auth.uid();
$$;

create or replace function private.purge_deleted_accounts() returns int
language plpgsql security definer set search_path to '' as $$
declare d record; c record; n int := 0;
begin
  for d in select user_id from private.account_deletions where purge_at <= now() loop
    for c in select distinct k.id, k.owner_id from public.clinics k where k.owner_id <> d.user_id loop
      perform private.reassign_rows(c.id, d.user_id, c.owner_id);
    end loop;
    delete from public.clinics where owner_id = d.user_id;
    update public.clinic_invites set used_by = null where used_by = d.user_id;
    delete from auth.users where id = d.user_id;
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function private.reassign_rows(uuid, uuid, uuid), private.purge_deleted_accounts() from public, anon, authenticated;
revoke all on function public.request_account_deletion(uuid), public.cancel_account_deletion(), public.account_deletion_due() from public, anon;
grant execute on function public.request_account_deletion(uuid), public.cancel_account_deletion(), public.account_deletion_due() to authenticated;

-- العيادة المؤرشفة: قراءة فقط للجميع
do $$
declare t text; op text; cond text := 'not exists (select 1 from public.clinics k where k.id = clinic_id and k.archived_at is not null)';
begin
  for t in select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'clinic_id' and c.table_name like 'clinic\_%'
      and c.table_name not in ('clinic_members', 'clinic_invites', 'clinic_member_grants', 'clinic_audit')
  loop
    foreach op in array array['insert', 'update', 'delete'] loop
      execute format('drop policy if exists %I on public.%I', t || '_frozen_' || op, t);
      execute format('create policy %I on public.%I as restrictive for %s to authenticated %s (%s)', t || '_frozen_' || op, t, op,
        case when op = 'insert' then 'with check' else 'using' end, cond);
    end loop;
  end loop;
end $$;

-- الحذف النهائي يوميًا إن كان pg_cron متاحًا؛ وإلا يُشغَّل private.purge_deleted_accounts() يدويًا
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('purge-deleted-accounts', '15 3 * * *', 'select private.purge_deleted_accounts()');
exception when others then raise notice 'pg_cron غير متاح: %', sqlerrm;
end $$;
