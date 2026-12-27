-- دوال المشغّلات (handle_new_user، rls_auto_enable) لا يجب أن تكون قابلة للاستدعاء عبر /rest/v1/rpc.
-- مشغّلات Postgres لا تتحقق من EXECUTE وقت التنفيذ (فقط عند إنشاء المشغّل)، فلا يتأثر التسجيل ولا التفعيل التلقائي لـ RLS.
-- أوصى بها فاحص الأمان في Supabase (lints 0028 و0029). آمن للتكرار.
do $$
begin
  if to_regprocedure('public.handle_new_user()') is not null then
    revoke all on function public.handle_new_user() from public, anon, authenticated;
  end if;
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke all on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
