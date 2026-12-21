-- رابط المريض (البند 4.5 في الخارطة): صفحة عامة يفتحها المريض برمز عشوائي فيرى موعده ويؤكده أو يطلب تغييره.
-- جدول معزول clinic_appt_links يحمل لقطة صغيرة فقط (اسم العيادة، الاسم الأول، التاريخ، الوقت، هاتف العيادة) وردّ المريض.
-- لا يُفتح للعموم إلا دالتان: appt_link_get وappt_link_respond. كل الباقي (إنشاء الرابط، قراءة الردود) للأعضاء المسجّلين.
-- يُلغى الرابط تلقائيًا إن حُذف الموعد أو تغيّر وقته أو لم يعد «مجدولًا». آمن للتشغيل أكثر من مرة. يتطلب 0013 و0014.

-- ───────────── 1) الجدول (القراءة للأعضاء فقط؛ الكتابة عبر الدوال أدناه) ─────────────
create table if not exists public.clinic_appt_links (
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  appt_id text not null,
  token text not null unique,
  clinic_name text not null default '',
  patient_first text not null default '',
  appt_date text not null,
  appt_time text not null,
  clinic_phone text not null default '',
  expires_at timestamptz not null,
  revoked boolean not null default false,
  response text check (response in ('confirmed', 'change')),
  response_pref text,
  response_note text,
  responded_at timestamptz,
  attempts int not null default 0,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (clinic_id, appt_id)
);
alter table public.clinic_appt_links enable row level security;

drop policy if exists clinic_appt_links_member_select on public.clinic_appt_links;
create policy clinic_appt_links_member_select on public.clinic_appt_links for select to authenticated
  using (private.clinic_can(clinic_id, 'clinic_appointments', false));

revoke all on table public.clinic_appt_links from anon, authenticated;
grant select on table public.clinic_appt_links to authenticated;

-- ───────────── 2) إنشاء الرابط (للأعضاء الذين يكتبون المواعيد) ─────────────
-- يُعيد نفس الرمز إن وُجد رابط لهذا الموعد (يُفعَّل من جديد وتُصفَّر الردود إن تغيّر الوقت).
create or replace function public.create_appt_link(
  cid uuid, appt text, p_clinic text, p_name text, p_date text, p_time text, p_phone text, p_expires timestamptz
) returns text
language plpgsql security definer set search_path to '' as $$
declare tok text;
begin
  if (select auth.uid()) is null or not private.clinic_can(cid, 'clinic_appointments', true) then
    raise exception 'not allowed';
  end if;
  if appt is null or length(appt) not between 1 and 64 then raise exception 'bad appointment'; end if;
  if p_date !~ '^\d{4}-\d{2}-\d{2}$' or p_time !~ '^\d{2}:\d{2}$' then raise exception 'bad time'; end if;
  if p_expires is null then raise exception 'bad expiry'; end if;

  insert into public.clinic_appt_links as l
    (clinic_id, appt_id, token, clinic_name, patient_first, appt_date, appt_time, clinic_phone, expires_at, created_by)
  values
    (cid, appt, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
     left(coalesce(p_clinic, ''), 80), left(coalesce(p_name, ''), 40), p_date, p_time,
     left(coalesce(p_phone, ''), 30), p_expires, (select auth.uid()))
  on conflict (clinic_id, appt_id) do update set
    clinic_name = excluded.clinic_name,
    patient_first = excluded.patient_first,
    clinic_phone = excluded.clinic_phone,
    expires_at = excluded.expires_at,
    response = case when l.appt_date = excluded.appt_date and l.appt_time = excluded.appt_time and not l.revoked
                    then l.response else null end,
    response_pref = case when l.appt_date = excluded.appt_date and l.appt_time = excluded.appt_time and not l.revoked
                    then l.response_pref else null end,
    response_note = case when l.appt_date = excluded.appt_date and l.appt_time = excluded.appt_time and not l.revoked
                    then l.response_note else null end,
    responded_at = case when l.appt_date = excluded.appt_date and l.appt_time = excluded.appt_time and not l.revoked
                    then l.responded_at else null end,
    attempts = case when l.appt_date = excluded.appt_date and l.appt_time = excluded.appt_time and not l.revoked
                    then l.attempts else 0 end,
    appt_date = excluded.appt_date,
    appt_time = excluded.appt_time,
    revoked = false,
    updated_at = now()
  returning token into tok;
  return tok;
end;
$$;
revoke all on function public.create_appt_link(uuid, text, text, text, text, text, text, timestamptz) from public, anon;
grant execute on function public.create_appt_link(uuid, text, text, text, text, text, text, timestamptz) to authenticated;

-- ───────────── 3) دالتا المريض (مفتوحتان للعموم، تحتاجان الرمز) ─────────────
create or replace function public.appt_link_get(t text) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare r public.clinic_appt_links%rowtype; st text;
begin
  if t is null or length(t) not between 32 and 128 then return jsonb_build_object('state', 'invalid'); end if;
  select * into r from public.clinic_appt_links where token = t;
  if not found then return jsonb_build_object('state', 'invalid'); end if;
  st := case when r.revoked then 'revoked' when r.expires_at < now() then 'expired' else 'ok' end;
  if st <> 'ok' then
    return jsonb_build_object('state', st, 'clinic', r.clinic_name, 'phone', r.clinic_phone);
  end if;
  return jsonb_build_object('state', 'ok', 'clinic', r.clinic_name, 'phone', r.clinic_phone,
    'name', r.patient_first, 'date', r.appt_date, 'time', r.appt_time,
    'response', r.response, 'pref', r.response_pref, 'note', r.response_note);
end;
$$;

create or replace function public.appt_link_respond(t text, act text, pref text default null, note text default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare n int;
begin
  if t is null or length(t) not between 32 and 128 or act not in ('confirm', 'change') then
    return jsonb_build_object('state', 'invalid');
  end if;
  update public.clinic_appt_links set
    response = case act when 'confirm' then 'confirmed' else 'change' end,
    response_pref = case when act = 'change' then left(nullif(trim(coalesce(pref, '')), ''), 100) end,
    response_note = case when act = 'change' then left(nullif(trim(coalesce(note, '')), ''), 300) end,
    responded_at = now(),
    attempts = attempts + 1,
    updated_at = now()
  where token = t and not revoked and expires_at > now() and attempts < 10;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('state', 'unavailable'); end if;
  return public.appt_link_get(t);
end;
$$;

revoke all on function public.appt_link_get(text) from public;
revoke all on function public.appt_link_respond(text, text, text, text) from public;
grant execute on function public.appt_link_get(text) to anon, authenticated;
grant execute on function public.appt_link_respond(text, text, text, text) to anon, authenticated;

-- ───────────── 4) إلغاء الرابط تلقائيًا عند حذف الموعد أو تغيّر وقته أو حالته ─────────────
create or replace function private.revoke_appt_links() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  if new.deleted is distinct from old.deleted
     or (new.data ->> 'date') is distinct from (old.data ->> 'date')
     or (new.data ->> 'startTime') is distinct from (old.data ->> 'startTime')
     or (new.data ->> 'status') is distinct from (old.data ->> 'status') then
    update public.clinic_appt_links l set revoked = true, updated_at = now()
    where l.clinic_id = new.clinic_id and l.appt_id = new.id and not l.revoked
      and (new.deleted
           or (new.data ->> 'status') not in ('scheduled', 'arrived')
           or (new.data ->> 'date') is distinct from l.appt_date
           or (new.data ->> 'startTime') is distinct from l.appt_time);
  end if;
  return new;
end;
$$;
revoke all on function private.revoke_appt_links() from public, anon, authenticated;

drop trigger if exists clinic_appt_links_revoke on public.clinic_appointments;
create trigger clinic_appt_links_revoke after update on public.clinic_appointments
  for each row execute function private.revoke_appt_links();
