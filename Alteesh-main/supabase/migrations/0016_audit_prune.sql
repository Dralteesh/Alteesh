-- تنظيف سجل النشاط تلقائيًا (أقدم من 180 يومًا) دون مجدوِل خارجي: يُنفَّذ بنسبة ~2% من عمليات التسجيل ولعيادة الصف نفسها فقط.
-- آمن للتشغيل أكثر من مرة. يتطلب 0015.
create or replace function private.audit_row() returns trigger
language plpgsql security definer set search_path to '' as $$
declare act text; lbl text; src jsonb;
begin
  if (select auth.uid()) is null then return new; end if;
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
  if random() < 0.02 then
    delete from public.clinic_audit where clinic_id = new.clinic_id and at < now() - interval '180 days';
  end if;
  return new;
end;
$$;
revoke all on function private.audit_row() from public, anon, authenticated;
