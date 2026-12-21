-- المرحلة 3: سجل نشاط العيادة (من أنشأ/عدّل/حذف ماذا ومتى). للمالك فقط. يُملأ تلقائيًا بمشغّل على جداول العيادة.
-- يسجّل الاسم/العنوان فقط (label ≤ 60 حرفًا) لا محتوى السجل كاملًا. لا يسجّل التعديلات التي لا تغيّر البيانات.
-- آمن للتشغيل أكثر من مرة. يتطلب 0013 و0014.

create table if not exists public.clinic_audit (
  id bigint generated always as identity primary key,
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid,
  table_name text not null,
  item_id text not null,
  action text not null check (action in ('create','update','delete')),
  label text,
  at timestamptz not null default now()
);
create index if not exists clinic_audit_clinic_at_idx on public.clinic_audit (clinic_id, at desc);
alter table public.clinic_audit enable row level security;
drop policy if exists audit_select_owner on public.clinic_audit;
create policy audit_select_owner on public.clinic_audit for select to authenticated using (private.clinic_role(clinic_id) = 'owner');
revoke all on table public.clinic_audit from anon;
revoke insert, update, delete, truncate on table public.clinic_audit from authenticated;

create or replace function private.audit_row() returns trigger
language plpgsql security definer set search_path to '' as $$
declare act text; lbl text; src jsonb;
begin
  if (select auth.uid()) is null then return new; end if; -- ترحيلات/خدمة: لا تسجيل
  if tg_op = 'INSERT' then
    act := case when new.deleted then 'delete' else 'create' end;
  else
    if new.deleted and not old.deleted then act := 'delete';
    elsif old.deleted and not new.deleted then act := 'create';
    elsif new.data is distinct from old.data or new.deleted is distinct from old.deleted then act := 'update';
    else return new; end if;
  end if;
  src := case when act = 'delete' and tg_op = 'UPDATE' then old.data else new.data end;
  lbl := left(coalesce(src ->> 'name', src ->> 'title', src ->> 'procedure', src ->> 'drug', ''), 60);
  insert into public.clinic_audit (clinic_id, user_id, table_name, item_id, action, label)
  values (new.clinic_id, (select auth.uid()), tg_table_name::text, new.id, act, nullif(lbl, ''));
  return new;
end;
$$;
revoke all on function private.audit_row() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'clinic_patients','clinic_appointments','clinic_sessions','clinic_payments','clinic_drugs','clinic_prescriptions',
    'clinic_inventory','clinic_stock_moves','clinic_treatment_plans','clinic_expenses','clinic_price_list','clinic_packages',
    'clinic_waitlist','clinic_sterilization','clinic_ortho_cases','clinic_consents','clinic_install_plans','clinic_lab_orders',
    'clinic_perio_charts','clinic_dental_exams','clinic_invoices'
  ] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop trigger if exists %I on public.%I', t || '_audit', t);
    execute format('create trigger %I after insert or update on public.%I for each row execute function private.audit_row()', t || '_audit', t);
  end loop;
end $$;

-- قراءة السجل بأسماء الأعضاء (للمالك فقط)
create or replace function public.clinic_audit_list(cid uuid, lim int default 100)
returns table (at timestamptz, who text, table_name text, action text, label text)
language plpgsql stable security definer set search_path to '' as $$
begin
  if private.clinic_role(cid) is distinct from 'owner' then raise exception 'owner only'; end if;
  return query
    select a.at, coalesce(nullif(p.display_name, ''), u.email::text, '—'), a.table_name, a.action, a.label
    from public.clinic_audit a
    left join public.profiles p on p.id = a.user_id
    left join auth.users u on u.id = a.user_id
    where a.clinic_id = cid
    order by a.at desc
    limit greatest(1, least(lim, 500));
end;
$$;
revoke all on function public.clinic_audit_list(uuid, int) from public, anon;
grant execute on function public.clinic_audit_list(uuid, int) to authenticated;
