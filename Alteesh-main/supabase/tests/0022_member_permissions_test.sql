-- اختبار 0022 (صلاحيات قابلة للتعديل لكل عضو + دور ممرضة). يتطلب 0013 و0014 و0015 و0017 و0020 و0022.
-- آمن: كل شيء داخل كتلة واحدة تنتهي بـ raise exception فيُتراجع عنه كله. النتيجة في نص الخطأ: «PERMREPORT … الإخفاقات: 0» = ناجح.
-- يثبت: (1) الأدوار الأربعة القديمة بلا أي تغيير مقارنةً بمنطق 0017 الحرفي لكل جدول وقراءة/كتابة، (2) قالب الممرضة،
-- (3) التخصيص يتقدّم على القالب (تضييقًا وتوسيعًا، وللطبيب أيضًا)، (4) المالك للتخصيص فقط ولا يُخصَّص المالك ولا يُقبل شكل خاطئ،
-- (5) تخصيص مسبق في الدعوة، (6) الإزالة تحذف التخصيص، (7) RLS على جدول التخصيصات، (8) التدقيق، (9) create_invite بثلاث وسيطات ما زالت تعمل.
do $$
declare
  c1 constant uuid := '00000000-0000-0000-0000-0000000000d1';
  uO constant uuid := '00000000-0000-0000-0000-0000000000e1';
  uD constant uuid := '00000000-0000-0000-0000-0000000000e2';
  uS constant uuid := '00000000-0000-0000-0000-0000000000e3';
  uA constant uuid := '00000000-0000-0000-0000-0000000000e4';
  uN constant uuid := '00000000-0000-0000-0000-0000000000e5';
  uX constant uuid := '00000000-0000-0000-0000-0000000000e6';
  tbls constant text[] := array['clinic_patients','clinic_appointments','clinic_sessions','clinic_payments','clinic_waitlist',
    'clinic_lab_orders','clinic_invoices','clinic_install_plans','clinic_inventory','clinic_stock_moves','clinic_price_list',
    'clinic_packages','clinic_treatment_plans','clinic_expenses','clinic_drugs','clinic_settings','clinic_sterilization',
    'clinic_prescriptions','clinic_perio_charts','clinic_dental_exams','clinic_ortho_cases','clinic_consents','clinic_unknown_table'];
  t text; r text; w boolean; old_ boolean; new_ boolean; res text := ''; fails int := 0; total int := 0;
  inv_code text; n int; cnt int; g text;
begin
  set local session_replication_role = replica;
  insert into auth.users(id, aud, role, email) values
    (uO,'authenticated','authenticated','o@x.invalid'),(uD,'authenticated','authenticated','d@x.invalid'),
    (uS,'authenticated','authenticated','s@x.invalid'),(uA,'authenticated','authenticated','a@x.invalid'),
    (uN,'authenticated','authenticated','n@x.invalid'),(uX,'authenticated','authenticated','x@x.invalid');
  insert into public.clinics(id, name, owner_id) values (c1, 'perm-test', uO);
  insert into public.clinic_members(clinic_id, user_id, role) values
    (c1,uO,'owner'),(c1,uD,'doctor'),(c1,uS,'secretary'),(c1,uA,'assistant'),(c1,uN,'nurse');
  set local session_replication_role = origin;

  -- (1) مطابقة المنطق القديم (0017 حرفيًا) للأدوار الأربعة
  for r in select unnest(array['owner','doctor','secretary','assistant']) loop
    foreach t in array tbls || array['@analytics'] loop
      foreach w in array array[false, true] loop
        total := total + 1;
        -- المنطق القديم
        old_ := case
          when r in ('owner','doctor') then true
          when r = 'secretary' then
            case when t in ('clinic_patients','clinic_appointments','clinic_sessions','clinic_payments','clinic_waitlist','clinic_lab_orders','clinic_invoices','clinic_install_plans','clinic_inventory','clinic_stock_moves') then true
                 when t in ('clinic_price_list','clinic_packages','clinic_treatment_plans','clinic_expenses','clinic_drugs','clinic_settings') then not w
                 else false end
          else (not w) and t in ('clinic_patients','clinic_appointments','clinic_waitlist','clinic_lab_orders','clinic_inventory','clinic_stock_moves','clinic_sterilization','clinic_drugs','clinic_price_list','clinic_settings')
        end;
        perform set_config('request.jwt.claim.sub', (case r when 'owner' then uO when 'doctor' then uD when 'secretary' then uS else uA end)::text, true);
        new_ := private.clinic_can(c1, t, w);
        if new_ is distinct from old_ then fails := fails + 1; res := res || format(E'\nFAIL legacy %s/%s/%s: old=%s new=%s', r, t, case when w then 'write' else 'read' end, old_, new_); end if;
      end loop;
    end loop;
  end loop;

  -- (2) قالب الممرضة
  perform set_config('request.jwt.claim.sub', uN::text, true);
  total := total + 8;
  if not private.clinic_can(c1,'clinic_patients',true) then fails := fails+1; res := res||E'\nFAIL nurse writes patients'; end if;
  if not private.clinic_can(c1,'clinic_appointments',false) or private.clinic_can(c1,'clinic_appointments',true) then fails := fails+1; res := res||E'\nFAIL nurse appointments read-only'; end if;
  if private.clinic_can(c1,'clinic_payments',false) or private.clinic_can(c1,'clinic_invoices',false) then fails := fails+1; res := res||E'\nFAIL nurse no money'; end if;
  if not private.clinic_can(c1,'clinic_perio_charts',true) or not private.clinic_can(c1,'clinic_sterilization',true) then fails := fails+1; res := res||E'\nFAIL nurse writes medical+sterilization'; end if;
  if not private.clinic_can(c1,'clinic_prescriptions',false) or private.clinic_can(c1,'clinic_prescriptions',true) then fails := fails+1; res := res||E'\nFAIL nurse rx read-only'; end if;
  if private.clinic_can(c1,'clinic_expenses',false) then fails := fails+1; res := res||E'\nFAIL nurse no expenses'; end if;
  if private.clinic_can(c1,'clinic_unknown_table',false) then fails := fails+1; res := res||E'\nFAIL nurse unknown table'; end if;
  if private.clinic_can(c1,'@analytics',false) then fails := fails+1; res := res||E'\nFAIL nurse analytics'; end if;

  -- (3) و(4) التخصيص عبر الدوال كمالك
  perform set_config('request.jwt.claim.sub', uO::text, true);
  perform public.set_member_grants(c1, uS, '{"payments":0,"rx":2,"analytics":1}'::jsonb);
  perform set_config('request.jwt.claim.sub', uS::text, true);
  total := total + 6;
  if private.clinic_can(c1,'clinic_payments',false) or private.clinic_can(c1,'clinic_invoices',false) then fails := fails+1; res := res||E'\nFAIL secretary payments narrowed'; end if;
  if not private.clinic_can(c1,'clinic_prescriptions',true) then fails := fails+1; res := res||E'\nFAIL secretary rx widened'; end if;
  if not private.clinic_can(c1,'@analytics',false) then fails := fails+1; res := res||E'\nFAIL secretary analytics widened'; end if;
  if not private.clinic_can(c1,'clinic_patients',true) then fails := fails+1; res := res||E'\nFAIL secretary keeps template for untouched area'; end if;
  -- تخصيص عضو لا يغيّر غيره
  perform set_config('request.jwt.claim.sub', uA::text, true);
  if private.clinic_can(c1,'clinic_prescriptions',false) then fails := fails+1; res := res||E'\nFAIL other member unaffected'; end if;
  -- الطبيب يُضيَّق أيضًا، وجدول غير معروف يبقى له
  perform set_config('request.jwt.claim.sub', uO::text, true);
  perform public.set_member_grants(c1, uD, '{"payments":0,"expenses":1}'::jsonb);
  perform set_config('request.jwt.claim.sub', uD::text, true);
  if private.clinic_can(c1,'clinic_payments',false) or private.clinic_can(c1,'clinic_expenses',true) or not private.clinic_can(c1,'clinic_expenses',false)
     or not private.clinic_can(c1,'clinic_unknown_table',true) then fails := fails+1; res := res||E'\nFAIL doctor narrowed'; end if;
  -- تفريغ التخصيص يعيد القالب ويحذف الصف
  perform set_config('request.jwt.claim.sub', uO::text, true);
  perform public.set_member_grants(c1, uS, '{}'::jsonb);
  perform set_config('request.jwt.claim.sub', uS::text, true);
  total := total + 2;
  if not private.clinic_can(c1,'clinic_payments',true) or private.clinic_can(c1,'clinic_prescriptions',false) then fails := fails+1; res := res||E'\nFAIL reset to template'; end if;
  select count(*) into cnt from public.clinic_member_grants where clinic_id = c1 and user_id = uS;
  if cnt <> 0 then fails := fails+1; res := res||E'\nFAIL empty grants deletes row'; end if;

  -- المالك للتخصيص فقط، وأخطاء الشكل
  total := total + 7;
  foreach r in array array['D','S','A','N','X'] loop
    perform set_config('request.jwt.claim.sub', (case r when 'D' then uD when 'S' then uS when 'A' then uA when 'N' then uN else uX end)::text, true);
    begin
      perform public.set_member_grants(c1, uA, '{"lab":0}'::jsonb);
      fails := fails+1; res := res||format(E'\nFAIL %s could set grants', r);
    exception when others then null; end;
  end loop;
  perform set_config('request.jwt.claim.sub', uO::text, true);
  begin perform public.set_member_grants(c1, uO, '{"lab":0}'::jsonb); fails := fails+1; res := res||E'\nFAIL owner grants editable';
  exception when others then if sqlerrm not like '%cannot edit the owner%' then fails := fails+1; res := res||E'\nFAIL owner msg '||sqlerrm; end if; end;
  begin perform public.set_member_grants(c1, uA, '{"nonsense":1}'::jsonb); fails := fails+1; res := res||E'\nFAIL bad key accepted';
  exception when others then if sqlerrm not like '%bad grants%' then fails := fails+1; res := res||E'\nFAIL bad key msg '||sqlerrm; end if; end;
  begin perform public.set_member_grants(c1, uA, '{"lab":3}'::jsonb); fails := fails+1; res := res||E'\nFAIL bad level accepted';
  exception when others then null; end;
  begin perform public.set_member_grants(c1, uX, '{"lab":1}'::jsonb); fails := fails+1; res := res||E'\nFAIL non-member accepted';
  exception when others then null; end;

  -- (5) تخصيص مسبق في الدعوة + (9) التوقيع القديم ذو الثلاث وسيطات
  perform set_config('request.jwt.claim.sub', uO::text, true);
  total := total + 5;
  inv_code := public.create_invite(c1, 'nurse', 7, '{"payments":2,"rx":2}'::jsonb);
  perform set_config('request.jwt.claim.sub', uX::text, true);
  perform public.join_clinic(inv_code);
  select count(*) into cnt from public.clinic_member_grants where clinic_id = c1 and user_id = uX and grants = '{"payments":2,"rx":2}'::jsonb;
  if cnt <> 1 then fails := fails+1; res := res||E'\nFAIL invite grants copied'; end if;
  if not private.clinic_can(c1,'clinic_payments',true) or not private.clinic_can(c1,'clinic_prescriptions',true) or not private.clinic_can(c1,'clinic_patients',true) then
    fails := fails+1; res := res||E'\nFAIL joined member effective grants'; end if;
  perform set_config('request.jwt.claim.sub', uO::text, true);
  inv_code := public.create_invite(c1, 'assistant');
  select i.grants::text into g from public.clinic_invites i where i.code = inv_code;
  if g is distinct from '{}' then fails := fails+1; res := res||E'\nFAIL 3-arg invite default grants'; end if;
  begin perform public.create_invite(c1, 'hacker'); fails := fails+1; res := res||E'\nFAIL bad role invite accepted';
  exception when others then null; end;

  -- (6) الإزالة تحذف التخصيص
  total := total + 1;
  perform public.remove_member(c1, uX);
  select count(*) into cnt from public.clinic_member_grants where clinic_id = c1 and user_id = uX;
  if cnt <> 0 then fails := fails+1; res := res||E'\nFAIL removal deletes grants'; end if;

  -- (7) RLS على جدول التخصيصات
  total := total + 5;
  perform public.set_member_grants(c1, uA, '{"lab":0}'::jsonb);
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', uO::text, true);
  select count(*) into cnt from public.clinic_member_grants where clinic_id = c1;
  if cnt < 2 then fails := fails+1; res := res||E'\nFAIL owner reads all grants'; end if;
  perform set_config('request.jwt.claim.sub', uA::text, true);
  select count(*) into cnt from public.clinic_member_grants where clinic_id = c1;
  if cnt <> 1 then fails := fails+1; res := res||E'\nFAIL member reads only own grants'; end if;
  perform set_config('request.jwt.claim.sub', uS::text, true);
  select count(*) into cnt from public.clinic_member_grants where clinic_id = c1;
  if cnt <> 0 then fails := fails+1; res := res||E'\nFAIL member without grants sees none'; end if;
  begin insert into public.clinic_member_grants(clinic_id,user_id,grants) values (c1,uS,'{"payments":2}'); fails := fails+1; res := res||E'\nFAIL direct insert allowed';
  exception when others then null; end;
  begin update public.clinic_member_grants set grants = '{}' where user_id = uA; get diagnostics n = row_count; if n > 0 then fails := fails+1; res := res||E'\nFAIL direct update allowed'; end if;
  exception when others then null; end;
  execute 'reset role';

  -- (8) التدقيق: التغيير يُسجَّل، والإزالة بالتتالي لا تضيف سطرًا
  total := total + 1;
  select count(*) into cnt from public.clinic_audit where clinic_id = c1 and table_name = 'clinic_member_grants';
  if cnt < 3 then fails := fails+1; res := res||format(E'\nFAIL audit rows (%s)', cnt); end if;

  raise exception E'PERMREPORT فحوص: %, الإخفاقات: %\n%', total, fails, res;
end $$;
