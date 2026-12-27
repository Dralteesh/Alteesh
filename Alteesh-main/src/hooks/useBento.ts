import { createContext, useContext, useState } from "react";
import { usePathname } from "expo-router";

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
 * تقرير غلاف الشاشة: قسم العيادة Bento دائمًا، وباقي التطبيق كلاسيكي. لا يُقرأ الإعداد المحفوظ.
 * مسار الشاشة يُثبَّت عند تركيبها فلا تتغيّر أشكال الشاشات المغطّاة أثناء التنقل.
 * force: لشاشات تعرف أنها عيادة (تبويب العيادة).
 */
export function useBentoScope(force?: boolean): boolean {
  const path = usePathname();
  const [inClinic] = useState<boolean>(() => !!force || isClinicPath(path));
  return inClinic;
}

/** للشاشات المخصّصة: نسخة bento دائمًا (الفرع الكلاسيكي يُحذف لاحقًا) */
export function useClinicBento(): boolean {
  return true;
}
