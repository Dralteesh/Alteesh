import { useSettings } from "@/store/settings/useSettings";

/** الاسم المحايد عند عدم ضبط اسم للتطبيق ولا للعيادة */
export const DEFAULT_APP_NAME = "Dentist Planner";

/** اسم التطبيق الظاهر: اسم التطبيق المخصّص، ثم اسم العيادة، ثم الاسم المحايد */
export function useAppTitle(): string {
  return useSettings((s) => s.appName || s.clinicName || DEFAULT_APP_NAME);
}

/** نفس الاسم خارج المكوّنات */
export function appTitle(): string {
  const s = useSettings.getState();
  return s.appName || s.clinicName || DEFAULT_APP_NAME;
}
