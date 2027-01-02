/**
 * ثيمات الألوان الفاتحة (ROADMAP 5.8): منطق نقي يغطيه scripts/tests/ui/test-ui-prefs.ts.
 * الوضع الليلي له إعداده الخاص ولا يتأثر بهذه الثيمات. «default» = الألوان الحالية بلا أي تعديل.
 * القيم مأخوذة من التصميم الاحتياطي القديم (src/_dormant/themes.ts) بعد فحص التباين.
 */
import { luminance, rgbTriplet } from "@/lib/theme/color";
import { getThemeId } from "@/lib/theme/themeMode";

export type ThemeId = "default" | "calm" | "medical" | "classic";
export type ThemeKey = "page" | "surface" | "surface2" | "line" | "ink" | "mute" | "accent";
export type ThemePalette = Record<ThemeKey, string>;

export const THEME_IDS: ThemeId[] = ["default", "calm", "medical", "classic"];
export const THEME_LABEL: Record<ThemeId, string> = { default: "الأصلي", calm: "هادئ", medical: "طبي أخضر", classic: "كلاسيكي دافئ" };
export const THEME_HINT: Record<ThemeId, string> = {
  default: "الألوان الحالية كما عهدتها.",
  calm: "رمادي مزرق نظيف مع أزرق صريح.",
  medical: "أخضر مائل للأزرق، أنسب لجو العيادة.",
  classic: "خلفية دافئة بلون الورق مع قرميدي.",
};

/** الأصلي لا يعدّل شيئًا (undefined) فتبقى قيم Clr الأصلية */
export const THEMES: Record<Exclude<ThemeId, "default">, ThemePalette> = {
  calm: { page: "#F6F7F9", surface: "#FFFFFF", surface2: "#F8FAFC", line: "#E5E7EB", ink: "#0F172A", mute: "#5B6B80", accent: "#2563EB" },
  medical: { page: "#F2F8F6", surface: "#FFFFFF", surface2: "#F7FBFA", line: "#D5E7E1", ink: "#0B2B26", mute: "#4F6F68", accent: "#0F766E" },
  classic: { page: "#FAF7F2", surface: "#FFFFFF", surface2: "#FCFAF6", line: "#E7DFD2", ink: "#2B2118", mute: "#7A6B5A", accent: "#9A3412" },
};

export const isThemeId = (v: unknown): v is ThemeId => THEME_IDS.includes(v as ThemeId);
export const normalizeTheme = (v: unknown): ThemeId => (isThemeId(v) ? v : "default");

/** قيمة الثيم الحالي للمفتاح، أو undefined (الأصلي) فتُستعمل القيمة الافتراضية */
export function themeColor(key: ThemeKey, id: string = getThemeId()): string | undefined {
  return id in THEMES ? THEMES[id as keyof typeof THEMES][key] : undefined;
}

/** متغيّرات CSS لأصناف tailwind (bg-bg وbg-surface وborder-line وtext-muted وtext-ink) */
export function themeCssVars(id: ThemeId): Record<string, string> {
  if (id === "default") return {};
  const p = THEMES[id];
  return { "--c-bg": rgbTriplet(p.page), "--c-surface": rgbTriplet(p.surface), "--c-line": rgbTriplet(p.line), "--c-muted": rgbTriplet(p.mute), "--c-ink": rgbTriplet(p.ink) };
}

/** نسبة التباين WCAG بين لونين (1..21) */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
