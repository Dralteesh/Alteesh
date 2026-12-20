import { Clr } from "@/design/ui";

/** قوة كلمة المرور 0..3 (للمؤشر وتعبير الشخصية؛ الحدّ الأدنى المقبول يبقى 8 أحرف) */
export function strengthOf(pw: string): 0 | 1 | 2 | 3 {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return Math.max(1, Math.min(3, s)) as 1 | 2 | 3;
}
export const STRENGTH = [
  { label: "", color: Clr.line },
  { label: "ضعيفة", color: "#DC2626" },
  { label: "متوسطة", color: "#D97706" },
  { label: "قوية", color: "#16A34A" },
] as const;
