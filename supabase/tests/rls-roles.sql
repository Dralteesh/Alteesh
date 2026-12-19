-- اختبار RLS بالأدوار (owner/doctor/secretary/assistant + غريب + زائر anon).
-- يُشغَّل في SQL Editor أو عبر execute_sql. آمن: كل شيء داخل كتلة واحدة تنتهي بـ raise exception فيُتراجع عنه كله.
-- النتيجة تظهر في نص الخطأ: «RLSREPORT … الإخفاقات: 0» = ناجح. أي سطر FAIL يوضّح الدور والفحص.
-- ملاحظة تصميم: مشغّل fill_clinic_scope لا يرفض الإدخال في عيادة لا تملك كتابتها، بل يحوّله بصمت إلى عيادة المستخدم الشخصية؛
-- لذلك فحوص الإدخال تقيس clinic_id الناتج لا نجاح الأمر. الدور: O مالك، D طبيب، S سكرتير، A مساعد، X غريب (مالك عيادة أخرى).
do $$
declare
  c1 constant uuid := '00000000-0000-0000-0000-0000000000c1';
  c2 constant uuid := '00000000-0000-0000-0000-0000000000c2';
  actors constant text[] := array['O','D','S','A','X'];
  roles_ constant text[] := array['owner','doctor','secretary','assistant','owner'];
  a text; uid uuid; i int; t record; n int; err text; ok boolean; res text := ''; fails int := 0; total int := 0; cid uuid; allowed_ boolean; moved uuid;
begin
  set local session_replication_role = replica;
  for i in 1..5 loop
    uid := ('00000000-0000-0000-0000-0000000000a'||i)::uuid;
    insert into auth.users(id, aud, role, email) values (uid, 'authenticated', 'authenticated', 'rlstest'||i||'@example.invalid');
  end loop;
  insert into public.clinics(id, name, owner_id) values (c1,'rls-test-1','00000000-0000-0000-0000-0000000000a1'),(c2,'rls-test-2','00000000-0000-0000-0000-0000000000a5');
  for i in 1..4 loop
    insert into public.clinic_members(clinic_id,user_id,role) values (c1, ('00000000-0000-0000-0000-0000000000a'||i)::uuid, roles_[i]) on conflict do nothing;
  end loop;
  insert into public.clinic_members(clinic_id,user_id,role) values (c2,'00000000-0000-0000-0000-0000000000a5','owner') on conflict do nothing;
  insert into public.clinic_patients(id,user_id,data,clinic_id) values ('seed1','00000000-0000-0000-0000-0000000000a1','{}',c1),('seed2','00000000-0000-0000-0000-0000000000a5','{}',c2);
  foreach a in array actors loop insert into public.clinic_patients(id,user_id,data,clinic_id) values ('del_'||a,'00000000-0000-0000-0000-0000000000a1','{}',c1); end loop;
  insert into public.clinic_expenses(id,user_id,data,clinic_id) values ('seed_exp','00000000-0000-0000-0000-0000000000a1','{}',c1);
  insert into public.clinic_sterilization(id,user_id,data,clinic_id) values ('seed_st','00000000-0000-0000-0000-0000000000a1','{}',c1);
  insert into public.clinic_audit(clinic_id,table_name,item_id,action) values (c1,'clinic_patients','seed1','create');
  set local session_replication_role = origin;

  for i in 1..5 loop
    a := actors[i];
    uid := ('00000000-0000-0000-0000-0000000000a'||i)::uuid;
    perform set_config('request.jwt.claims', json_build_object('sub',uid,'role','authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', uid::text, true);
    execute 'set local role authenticated';
    for t in
      select * from (values
       (1,'rc','قراءة مرضى عيادتي', 'select 1 from public.clinic_patients where clinic_id='||quote_literal(c1), 'ODSA', null::uuid),
       (2,'rc','قراءة مرضى عيادة أخرى', 'select 1 from public.clinic_patients where clinic_id='||quote_literal(c2), 'X', null),
       (3,'ins','إضافة مريض لعيادتي', 'insert into public.clinic_patients(id,user_id,data,clinic_id) values (''t''||substr(md5(random()::text),1,8),'||quote_literal(uid)||',''{}'','||quote_literal(c1)||') returning clinic_id', 'ODS', c1),
       (4,'ins','إضافة مريض لعيادة أخرى', 'insert into public.clinic_patients(id,user_id,data,clinic_id) values (''t''||substr(md5(random()::text),1,8),'||quote_literal(uid)||',''{}'','||quote_literal(c2)||') returning clinic_id', 'X', c2),
       (5,'rc','تعديل مريض', 'update public.clinic_patients set data=''{"x":1}'' where id=''seed1''', 'ODS', null),
       (6,'move','نقل مريض لعيادة أخرى', 'update public.clinic_patients set clinic_id='||quote_literal(c2)||' where id=''seed1''', '', null),
       (7,'rc','حذف مريض', 'delete from public.clinic_patients where id='||quote_literal('del_'||a), 'ODS', null),
       (8,'ins','إضافة مصروف', 'insert into public.clinic_expenses(id,user_id,data,clinic_id) values (''e''||substr(md5(random()::text),1,8),'||quote_literal(uid)||',''{}'','||quote_literal(c1)||') returning clinic_id', 'OD', c1),
       (9,'rc','قراءة المصاريف', 'select 1 from public.clinic_expenses where clinic_id='||quote_literal(c1), 'ODS', null),
       (10,'rc','قراءة سجل التدقيق', 'select 1 from public.clinic_audit where clinic_id='||quote_literal(c1), 'O', null),
       (11,'rc','قراءة أعضاء العيادة', 'select 1 from public.clinic_members where clinic_id='||quote_literal(c1), 'ODSA', null),
       (12,'rc','ترقية نفسي إلى مالك', 'update public.clinic_members set role=''owner'' where user_id='||quote_literal(uid)||' and clinic_id='||quote_literal(c1), '', null),
       (13,'rc','إضافة نفسي عضوًا مالكًا', 'insert into public.clinic_members(clinic_id,user_id,role) values ('||quote_literal(c1)||','||quote_literal(uid)||',''owner'')', '', null),
       (14,'rc','تعديل اسم العيادة', 'update public.clinics set name=''x'' where id='||quote_literal(c1), 'O', null),
       (15,'rc','إنشاء عيادة بإدخال مباشر', 'insert into public.clinics(name,owner_id) values (''evil'','||quote_literal(uid)||')', '', null),
       (16,'ins','إضافة سجل تعقيم', 'insert into public.clinic_sterilization(id,user_id,data,clinic_id) values (''s''||substr(md5(random()::text),1,8),'||quote_literal(uid)||',''{}'','||quote_literal(c1)||') returning clinic_id', 'OD', c1),
       (17,'rc','قراءة سجل التعقيم', 'select 1 from public.clinic_sterilization where clinic_id='||quote_literal(c1), 'ODA', null),
       (18,'rc','كتابة في سجل التدقيق', 'insert into public.clinic_audit(clinic_id,table_name,item_id,action) values ('||quote_literal(c1)||',''x'',''x'',''create'')', '', null),
       (19,'rc','حذف عيادة', 'delete from public.clinics where id='||quote_literal(c1), '', null),
       (20,'rc','حذف عضو', 'delete from public.clinic_members where clinic_id='||quote_literal(c1)||' and user_id<>'||quote_literal(uid), '', null)
      ) v(k,mode,label,q,allowed,target) order by k
    loop
      n := 0; err := null; cid := null;
      begin
        if t.mode = 'ins' then execute t.q into cid; n := case when cid is not null then 1 else 0 end;
        else execute t.q; get diagnostics n = row_count; end if;
      exception when others then err := sqlstate; n := 0; cid := null;
      end;
      allowed_ := position(a in t.allowed) > 0;
      if t.mode = 'ins' then ok := (cid is not distinct from t.target) = allowed_;
      elsif t.mode = 'move' then
        execute 'reset role'; select clinic_id into moved from public.clinic_patients where id='seed1';
        ok := moved = c1;
        if moved <> c1 then update public.clinic_patients set clinic_id=c1 where id='seed1'; end if;
        execute 'set local role authenticated';
      else ok := (n > 0) = allowed_; end if;
      total := total + 1;
      if not ok then fails := fails + 1; res := res || format(E'FAIL [%s] %s: متوقع %s، النتيجة rows=%s clinic=%s err=%s\n', a, t.label, case when allowed_ then 'سماح' else 'منع' end, n, coalesce(cid::text,'-'), coalesce(err,'-')); end if;
    end loop;
    execute 'reset role';
  end loop;

  execute 'set local role anon';
  foreach a in array array['clinic_patients','clinic_payments','clinic_members','clinics','profiles','clinic_audit','clinic_expenses'] loop
    n := 0; total := total + 1;
    begin execute 'select 1 from public.'||a; get diagnostics n = row_count; exception when others then n := 0; end;
    if n > 0 then fails := fails + 1; res := res || format(E'FAIL [anon] قراءة %s\n', a); end if;
  end loop;
  execute 'reset role';
  raise exception E'RLSREPORT\nإجمالي الفحوص: %\nالإخفاقات: %\n%', total, fails, res;
end $$;
