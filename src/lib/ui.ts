import { themeColor } from "@/lib/themePalettes";

/** خلفية الشاشات المحايدة بحسب الواجهة المعتمدة */
export function screenBg(): string {
  return themeColor("page") ?? "#F4F4F4";
}
