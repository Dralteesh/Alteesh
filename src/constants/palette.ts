import { luminance, mix, normalizeHex } from "@/lib/theme/color";
import { isDark } from "@/lib/theme/themeMode";
import type { ShiftType } from "@/types";

/** الألوان الافتراضية للأنواع الأربعة: أزرق / أصفر / أخضر / بنفسجي */
export const DEFAULT_TYPE_COLORS: Record<ShiftType, string> = {
  hospital: "#2563EB",
  maxillo: "#EAB308",
  private: "#0E6FA5",
  personal: "#7C3AED",
  w1: "#0891B2",
  w2: "#DB2777",
  w3: "#EA580C",
  w4: "#65A30D",
  w5: "#4F46E5",
  w6: "#0D9488",
  w7: "#B45309",
  w8: "#64748B",
};

export type TypeColors = {
  /** اللون الكامل */
  hex: string;
  /** خلفية فاتحة */
  soft: string;
  /** نص غامق فوق الخلفية الفاتحة */
  inkHex: string;
  /** نص فوق اللون الكامل (أبيض أو غامق حسب السطوع) */
  onSolid: string;
};

// قيم مضبوطة يدويًا للألوان الافتراضية (تحافظ على التصميم الأصلي)
const TUNED: Partial<Record<ShiftType, Omit<TypeColors, "hex">>> = {
  hospital: { soft: "#DBEAFE", inkHex: "#1E3A8A", onSolid: "#FFFFFF" },
  maxillo: { soft: "#FEF3C7", inkHex: "#713F12", onSolid: "#422006" },
  private: { soft: "#D6EBF7", inkHex: "#0A3A5A", onSolid: "#FFFFFF" },
  personal: { soft: "#EDE9FE", inkHex: "#4C1D95", onSolid: "#FFFFFF" },
};

const cache = new Map<string, TypeColors>();

/** يشتق باقي ألوان النوع من لونه الأساسي */
export function resolveTypeColors(type: ShiftType, input: string | undefined): TypeColors {
  const hex = normalizeHex(input) ?? DEFAULT_TYPE_COLORS[type];
  const dark = isDark();
  const key = `${type}:${hex}:${dark ? "d" : "l"}`;
  const hit = cache.get(key);
  if (hit) return hit;

  let out: TypeColors;
  const tuned = TUNED[type];
  if (dark) {
    // الوضع الليلي: خلفية معتمة بصبغة اللون ونص فاتح بصبغته
    out = {
      hex,
      soft: mix(hex, "#141B29", 0.8),
      inkHex: mix(hex, "#FFFFFF", 0.55),
      onSolid: luminance(hex) > 0.45 ? mix(hex, "#000000", 0.78) : "#FFFFFF",
    };
  } else if (hex === DEFAULT_TYPE_COLORS[type] && tuned) {
    out = { hex, ...tuned };
  } else {
    const inkHex = mix(hex, "#000000", 0.62);
    out = {
      hex,
      soft: mix(hex, "#FFFFFF", 0.86),
      inkHex,
      // لون فاتح (أصفر مثلًا) يحتاج نصًا غامقًا فوقه
      onSolid: luminance(hex) > 0.45 ? mix(hex, "#000000", 0.78) : "#FFFFFF",
    };
  }
  cache.set(key, out);
  return out;
}

/** ألوان جاهزة للاختيار السريع */
export const SWATCHES = [
  "#2563EB", "#0EA5E9", "#0891B2", "#14B8A6", "#16A34A", "#65A30D", "#EAB308",
  "#F59E0B", "#F97316", "#EF4444", "#DB2777", "#7C3AED", "#6366F1", "#64748B",
];

export type Preset = { id: string; label: string; colors: Partial<Record<ShiftType, string>> };

export const PRESETS: Preset[] = [
  { id: "default", label: "الافتراضي", colors: { ...DEFAULT_TYPE_COLORS } },
  {
    id: "calm",
    label: "هادئ",
    colors: { hospital: "#4F86C6", maxillo: "#E3B341", private: "#3C8DB8", personal: "#8B6FC0" },
  },
  {
    id: "vivid",
    label: "نابض",
    colors: { hospital: "#0066FF", maxillo: "#FFC800", private: "#0A84C6", personal: "#A020F0" },
  },
  {
    id: "contrast",
    label: "تباين عالٍ",
    colors: { hospital: "#1D4ED8", maxillo: "#CA8A04", private: "#0B5F8F", personal: "#6D28D9" },
  },
];
