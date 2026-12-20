import { themeColor } from "@/lib/themePalettes";

/** خلفية الشاشات المحايدة بحسب الثيم الحالي */
export function screenBg(): string {
  return themeColor("page") ?? "#F4F4F4";
}
