import { mix } from "@/lib/theme/color";
import { isDark } from "@/lib/theme/themeMode";
import { themeColor, type ThemeKey } from "@/lib/theme/themePalettes";

/**
 * قيم التصميم الموحّدة للواجهة (مصدر واحد للزوايا والمسافات والظلال والحركة).
 * الألوان تبقى في tailwind/global.css (الأنواع) وDS/PL (المنبّه/الواجهة الجديدة)؛ استعمل هذا الملف لما عداها.
 */
export const UI = {
  /** الزوايا: بطاقة كبيرة / بطاقة عادية / عنصر داخلي / حقل وزر / كبسولة */
  r: { card: 26, tile: 24, inner: 18, control: 14, pill: 999 },
  /** مسافات (مضاعفات 4) */
  sp: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
  /** أصغر منطقة لمس موصى بها (Android 48dp / iOS 44pt) */
  touch: 44,
  /** ظل خفيف موحّد للبطاقات المرتفعة والإشعارات */
  shadow: {
    soft: { shadowColor: "#0F172A", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
    lift: { shadowColor: "#0F172A", shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  },
  /** حركة: مدد قصيرة ثابتة */
  motion: { fast: 140, base: 220 },
  /** ألوان دلالية للحالة (نجاح/تنبيه/خطأ) */
  status: { good: "#16A34A", warn: "#D97706", bad: "#DC2626", info: "#2563EB" },
} as const;

/**
 * ألوان مشتركة بأسماء دلالية (بدل تكرار الرموز السداسية في الشاشات).
 * الأسماء القابلة للانقلاب تقرأ الوضع الليلي عند كل رسم (getters)؛ الباقي ثابت.
 * ملاحظة: white ثابت دائمًا (نص/أيقونة فوق لون مُلوَّن)؛ للخلفيات استعمل surface.
 */
const pick = (l: string, d: string) => (isDark() ? d : l);
/** كـ pick لكن النهاري يتبع ثيم الألوان المختار (5.8) إن كان للمفتاح قيمة فيه */
const pickT = (k: ThemeKey, l: string, d: string) => (isDark() ? d : themeColor(k) ?? l);
export const Clr = {
  // ثابتة
  white: "#FFFFFF",
  navy: "#0F1B3D",
  // قابلة للانقلاب في الوضع الليلي
  /** خلفية فاتحة مكتوبة يدويًا: تبقى كما هي نهارًا، وتُعتَّم بصبغتها ليلًا */
  tint: (hex: string) => (isDark() ? mix(hex, "#141B29", 0.82) : hex),
  get page() { return pickT("page", "#F4F4F4", "#0E131C"); },
  get surface() { return pickT("surface", "#FFFFFF", "#1A2233"); },
  get surface2() { return pickT("surface2", "#F8FAFC", "#1E2636"); },
  get bgSoft() { return pick("#F1F5F9", "#222B3C"); },
  get line() { return pickT("line", "#E3E6EB", "#2C3648"); },
  get line2() { return pick("#CBD5E1", "#3A465C"); },
  get line3() { return pick("#E2E8F0", "#2E384C"); },
  get ink() { return pickT("ink", "#0F172A", "#E6EBF5"); },
  get ink2() { return pick("#1E293B", "#E2E8F0"); },
  get text2() { return pick("#334155", "#CBD5E1"); },
  get soft() { return pick("#475569", "#B4BFD1"); },
  get mute() { return pickT("mute", "#64748B", "#9AA7BC"); },
  get mute2() { return pick("#6B7280", "#9AA7BC"); },
  get faint() { return pick("#6B7A90", "#8996AC"); },
  get accent() { return pickT("accent", "#0E6FA5", "#38A5E0"); },
  get accentBg() { return pick("#EEF2FF", "#232B4A"); },
  get bad() { return pick("#DC2626", "#F87171"); },
  get badBg() { return pick("#FEE2E2", "#3B1C1F"); },
  get good() { return pick("#16A34A", "#4ADE80"); },
  get goodBg() { return pick("#DCFCE7", "#14301F"); },
  get warnInk() { return pick("#92400E", "#F5C26B"); },
  get warnBg() { return pick("#FEF3C7", "#3A2E14"); },
  get privSoft() { return pick("#D6EBF7", "#17303F"); },
  get goodInk() { return pick("#14532D", "#86EFAC"); },
  get badInk() { return pick("#991B1B", "#FCA5A5"); },
  get infoInk() { return pick("#1E3A8A", "#93C5FD"); },
  get info() { return pick("#2563EB", "#60A5FA"); },
  get warn() { return pick("#B45309", "#F5B041"); },
  get purple() { return pick("#7C3AED", "#A78BFA"); },
  get teal() { return pick("#0F766E", "#2DD4BF"); },
  get blueSoft() { return pick("#DBEAFE", "#1C2B4A"); },
};

/**
 * نسخة ثابتة بقيم النهار (لا تنقلب ليلًا) للشاشات التي لها ألوان خاصة بها:
 * القرّاء، الطقس، المصحف، مخطط الأسنان، لوحة التوقيع، الواجهة الجديدة، تقرير النوم.
 * تُقيَّم عند تحميل الوحدة قبل أي رسم، أي والوضع الليلي مطفأ.
 */
export const ClrLight: typeof Clr = { ...Clr, tint: (hex: string) => hex };
