import { effectiveUiMode } from "@/lib/launchHidden";
import { useMemo, type ReactNode } from "react";
import { View } from "react-native";
import { usePathname } from "expo-router";
import { vars } from "nativewind";
import { resolveTypeColors } from "@/constants/palette";
import { SHIFT_TYPES, applyTypeSettings } from "@/constants/shiftTypes";
import { PL } from "@/design/planner";
import { useIsDark } from "@/hooks/useIsDark";
import { rgbTriplet } from "@/lib/color";
import { isDark, setCardColors, setDark, setThemeId } from "@/lib/themeMode";
import { themeCssVars } from "@/lib/themePalettes";
import { useUiPrefs } from "@/store/useUiPrefs";
import { useSettings } from "@/store/useSettings";

/** قيم الوضع الليلي للمتغيّرات (RGB): تقابل Clr و tailwind (slate/red/amber) */
const DARK_VARS: Record<string, string> = {
  "--c-bg": "14 19 28",
  "--c-surface": "26 34 51",
  "--c-line": "44 54 72",
  "--c-muted": "154 167 188",
  "--c-ink": "230 235 245",
  "--c-danger": "248 113 113",
  "--s50": "30 38 54", "--s100": "35 44 62", "--s200": "46 56 76", "--s300": "60 72 96", "--s400": "131 146 171",
  "--s500": "154 167 188", "--s600": "180 191 209", "--s700": "203 213 225", "--s800": "226 232 240", "--s900": "241 245 249",
  "--red50": "59 28 31", "--red200": "107 43 48", "--red600": "248 113 113", "--red900": "252 165 165",
  "--amb50": "58 46 20", "--amb100": "70 55 26", "--amb200": "92 72 32", "--amb300": "138 106 42", "--amb900": "245 194 107",
};

/** شاشات لها ألوانها الخاصة (قرّاء، مصحف، طقس، تقرير نوم): تبقى بمتغيّرات النهار حتى في الوضع الليلي */
const LIGHT_ROUTES = ["/quran", "/weather"];
const LIGHT_VARS: Record<string, string> = {
  "--c-bg": "244 244 244", "--c-surface": "255 255 255", "--c-line": "227 230 235", "--c-muted": "94 102 117",
  "--c-ink": "15 23 42", "--c-danger": "220 38 38",
  "--s50": "248 250 252", "--s100": "241 245 249", "--s200": "226 232 240", "--s300": "203 213 225", "--s400": "148 163 184",
  "--s500": "100 116 139", "--s600": "71 85 105", "--s700": "51 65 85", "--s800": "30 41 59", "--s900": "15 23 42",
  "--red50": "254 242 242", "--red200": "254 202 202", "--red600": "220 38 38", "--red900": "127 29 29",
  "--amb50": "255 251 235", "--amb100": "254 243 199", "--amb200": "253 230 138", "--amb300": "252 211 77", "--amb900": "120 53 15",
};

/**
 * يحقن ألوان الأنواع كمتغيرات CSS لتتبعها كل الأصناف (bg-hospital …).
 * وفي الوضع الليلي يقلب المتغيّرات المحايدة ويعيد اشتقاق ألوان الأنواع؛ ويُعيد بناء الشجرة
 * عند التبديل (key) ليقرأ كل مكوّن ألوان Clr الجديدة.
 */
export function ThemeRoot({ children }: { children: ReactNode }) {
  const typeColors = useSettings((s) => s.typeColors);
  const workplaces = useSettings((s) => s.workplaces);
  const uiMode = effectiveUiMode(useSettings((s) => s.uiMode));
  const dark = useIsDark();
  const prefTheme = useUiPrefs((s) => s.theme);
  // ثيم الألوان للوضع النهاري وللواجهة الكلاسيكية فقط (الواجهة الجديدة لها ألوانها، والليلي له إعداده)
  const theme = uiMode === "planner" || dark ? "default" : prefTheme;
  setThemeId(theme);
  const cardColors = useUiPrefs((s) => s.cardColors);
  setCardColors(cardColors);
  const path = usePathname();
  const lightRoute = dark && LIGHT_ROUTES.some((r) => path === r || path.startsWith(r + "-") || path.startsWith(r + "/"));
  const style = useMemo(() => {
    // ألوان الأنواع في TYPE_META (soft/ink) تعتمد على الوضع: أعد تطبيقها قبل رسم الأبناء
    applyTypeSettings(typeColors, workplaces);
    const v: Record<string, string> = {};
    // في الشاشات «النهارية» نشتق ألوان الأنواع بالنهار مؤقتًا (دون المساس بحالة الوضع العامة)
    const prev = isDark();
    if (lightRoute) setDark(false);
    for (const t of SHIFT_TYPES) {
      const c = resolveTypeColors(t, typeColors?.[t]);
      v[`--c-${t}`] = rgbTriplet(c.hex);
      v[`--c-${t}-soft`] = rgbTriplet(c.soft);
      v[`--c-${t}-ink`] = rgbTriplet(c.inkHex);
    }
    setDark(prev);
    // الواجهة الجديدة: تلوين كل الشاشات القديمة بألوان Alteesh Planner
    Object.assign(v, themeCssVars(theme));
    if (uiMode === "planner" && !dark) {
      v["--c-bg"] = rgbTriplet(PL.bg);
      v["--c-surface"] = rgbTriplet(PL.white);
      v["--c-line"] = rgbTriplet(PL.border);
      v["--c-muted"] = rgbTriplet(PL.muted);
      v["--c-ink"] = rgbTriplet(PL.navy);
      v["--c-danger"] = rgbTriplet(PL.bad);
    }
    if (dark) Object.assign(v, lightRoute ? LIGHT_VARS : DARK_VARS);
    return vars(v);
  }, [typeColors, workplaces, uiMode, dark, lightRoute, theme]);
  return (
    <View key={`${dark ? "dark" : "light"}-${theme}-${JSON.stringify(cardColors)}`} style={[{ flex: 1 }, style]}>
      {children}
    </View>
  );
}
