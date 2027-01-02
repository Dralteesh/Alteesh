import { headColor, tileColor } from "@/lib/theme/cardColors";
import { mix } from "@/lib/theme/color";
import { getCardColors, isDark } from "@/lib/theme/themeMode";

/**
 * نظام تصميم bento لقسم العيادة (الخيار الثاني «شكل العيادة»).
 * القيم مأخوذة حرفيًا من تصاميم الواجهة: كحلي #0A3A5A، بطاقات متمدّدة بزاوية 24، شبكة 6 أعمدة بفجوة 8،
 * ترويسة بزاوية سفلية 32، أقل ارتفاع للمس 44. الألوان getters لتنقلب في الوضع الليلي.
 */
const pick = (l: string, d: string) => (isDark() ? d : l);

const head = () => {
  const c = getCardColors().brand;
  return c ? headColor(c) : undefined;
};
const tile = (id: "light" | "beige" | "blue") => {
  const c = getCardColors()[id];
  return c ? tileColor(c, isDark()) : undefined;
};

/** قياسات (px) */
export const BS = {
  /** زوايا */
  r: { tile: 24, head: 32, ctl: 12, field: 14, chip: 14, pill: 999 },
  /** مسافات */
  gap: 8,
  gapLg: 10,
  pad: 16,
  tilePadV: 10,
  tilePadH: 12,
  /** أقل ارتفاع للمس وللحقل */
  touch: 44,
  field: 48,
  /** أقصى عرض للمحتوى على الشاشات العريضة. ويندوز (الويب) بلا سقف: المحتوى يملأ النافذة (الاختبارات في Node تحصل على 560) */
  maxW: (typeof document !== "undefined" ? 100000 : 560) as number,
  /** أعمدة الشبكة */
  cols: 6,
  /** حجم الأيقونات الثلاثية الأبعاد */
  icon: { sm: 32, md: 40, lg: 56 },
} as const;

/** ألوان bento */
export const B = {
  get page() { return pick("#FFFFFF", "#0E131C"); },
  get navy() { return head() ?? "#0A3A5A"; },
  get head() { return head() ?? pick("#0A3A5A", "#0B2F47"); },
  get ink() { return pick("#0A3A5A", "#E6EBF5"); },
  get muted() { return pick("#526077", "#9AA7BC"); },
  get white() { return "#FFFFFF"; },
  get onNavy() { return "#FFFFFF"; },
  get onNavySoft() { const h = head(); return h ? mix("#FFFFFF", h, 0.18) : "#B9D8EE"; },
  get glass() { return "rgba(255,255,255,.14)"; },
  get glass2() { return "rgba(255,255,255,.18)"; },
  /** خلفيات البطاقات */
  get light() { return tile("light") ?? pick("#EEF7FD", "#17283A"); },
  get beige() { return tile("beige") ?? pick("#F3F6FA", "#222C3D"); },
  get blue() { return tile("blue") ?? pick("#DCEFFB", "#1D3C58"); },
  get blue2() { const c = tile("blue"); return c ? mix(c, isDark() ? "#0E131C" : "#FFFFFF", 0.3) : pick("#E6F4FC", "#21425F"); },
  /** حدود */
  get line() { return pick("#B9C6D6", "#33415A"); },
  get line2() { return pick("#C9D9E6", "#2C3A52"); },
  /** حالات */
  get goodBg() { return pick("#DCFCE7", "#14301F"); },
  get goodInk() { return pick("#14532D", "#86EFAC"); },
  get infoBg() { return pick("#DBEAFE", "#1C2B4A"); },
  get infoInk() { return pick("#1E3A8A", "#93C5FD"); },
  get warnBg() { return pick("#FEF3C7", "#3A2E14"); },
  get warnInk() { return pick("#92400E", "#F5C26B"); },
  get badBg() { return pick("#FEE2E2", "#3B1C1F"); },
  get badInk() { return pick("#991B1B", "#FCA5A5"); },
  get grayBg() { return pick("#F3F4F6", "#222B3C"); },
  get grayInk() { return pick("#374151", "#CBD5E1"); },
  get accent() { return (!isDark() && head()) || pick("#2F7FB5", "#5FB0E5"); },
  get bar2() { return pick("#2F7FB5", "#5FB0E5"); },
};

/** نغمات البطاقة */
export type BTone = "navy" | "light" | "beige" | "blue" | "blue2" | "good" | "warn" | "bad" | "white" | "appt" | "money" | "lab";

export type ToneStyle = { bg: string; fg: string; sub: string; border?: string };

export function toneStyle(t: BTone): ToneStyle {
  switch (t) {
    // لون ثابت لكل معنى (مثل ألوان مبارد العصب): المواعيد أزرق، المال أخضر، المخبر بنفسجي
    case "appt": return { bg: B.blue, fg: B.ink, sub: B.muted };
    case "money": return { bg: pick("#E4F6EC", "#163527"), fg: B.ink, sub: B.muted };
    case "lab": return { bg: pick("#EFEBFB", "#2C2547"), fg: B.ink, sub: B.muted };
    case "navy": return { bg: B.navy, fg: B.onNavy, sub: B.onNavySoft };
    case "beige": return { bg: B.beige, fg: B.ink, sub: B.muted };
    case "blue": return { bg: B.blue, fg: B.ink, sub: B.muted };
    case "blue2": return { bg: B.blue2, fg: B.ink, sub: B.muted };
    case "good": return { bg: B.goodBg, fg: B.goodInk, sub: B.goodInk };
    case "warn": return { bg: B.warnBg, fg: B.warnInk, sub: B.warnInk };
    case "bad": return { bg: B.badBg, fg: B.badInk, sub: B.badInk };
    case "white": return { bg: B.page, fg: B.ink, sub: B.muted, border: B.line };
    case "light":
    default: return { bg: B.light, fg: B.ink, sub: B.muted };
  }
}

/** تدوير ألوان البطاقات المتجاورة (الإيقاع المعتمد في التصاميم: فاتح ← بيج ← أزرق) */
export const TONE_CYCLE: BTone[] = ["light", "beige", "blue"];
export const toneAt = (i: number): BTone => TONE_CYCLE[i % TONE_CYCLE.length];
