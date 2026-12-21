import { createContext, useContext, useState } from "react";
import { usePathname } from "expo-router";
import { useSettings } from "@/store/useSettings";

/** هل هذا المسار من قسم العيادة؟ */
export function isClinicPath(p: string): boolean {
  return p === "/clinic" || p.startsWith("/clinic/") || p === "/clinic-members";
}

/** يُضبط من غلاف الشاشة (Screen/BScreen) ويقرؤه كل ما تحته: البطاقة، الزر، الحقل، الشرائح... */
export const BentoContext = createContext<boolean>(false);

/** هل المكوّن داخل شاشة عيادة بشكل bento؟ (للمكوّنات المشتركة) */
export function useBento(): boolean {
  return useContext(BentoContext);
}

/**
 * تقرير غلاف الشاشة: bento إن اختاره المستخدم والشاشة من العيادة.
 * مسار الشاشة يُثبَّت عند تركيبها فلا تتغيّر أشكال الشاشات المغطّاة أثناء التنقل؛ الإعداد نفسه حيّ.
 * force: لشاشات تعرف أنها عيادة (تبويب العيادة).
 */
export function useBentoScope(force?: boolean): boolean {
  const ui = useSettings((s) => s.clinicUi);
  const path = usePathname();
  const [inClinic] = useState<boolean>(() => !!force || isClinicPath(path));
  return ui === "bento" && inClinic;
}

/** للشاشات المخصّصة: اختيار النسخة (bento أم كلاسيكية) */
export function useClinicBento(): boolean {
  return useSettings((s) => s.clinicUi) === "bento";
}
