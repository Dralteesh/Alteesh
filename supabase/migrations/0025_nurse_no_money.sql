-- الممرضة: لا خطط ولا أسعار افتراضيًا. ما يمنحه المالك بنفسه (clinic_member_grants) يبقى كما هو.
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
      '{"patients":2,"appointments":1,"sessions":2,"payments":0,"plans":0,"prices":0,"expenses":0,"lab":1,"inventory":2,"drugs":1,"rx":1,"medical":2,"consents":1,"sterilization":2,"settings":1,"analytics":0}'::jsonb
    else '{}'::jsonb
  end
$$;
