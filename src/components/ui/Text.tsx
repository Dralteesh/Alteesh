import { createContext, useContext, type ReactNode } from "react";
import { StyleSheet, Text as RNText, type TextProps } from "react-native";
import { scaledType } from "@/lib/theme/textScale";
import { useSettings } from "@/store/settings/useSettings";
import { useBento } from "@/hooks/ui/useBento";
import { useIsDark } from "@/hooks/ui/useIsDark";
import { swapInk } from "@/lib/theme/textInk";

type Weight = "regular" | "semi" | "bold";

const FAMILY: Record<Weight, string> = {
  regular: "font-cairo",
  semi: "font-cairo-semi",
  bold: "font-cairo-bold",
};

/** أحجام أصناف tailwind الافتراضية (px) — نفسها التي يطبّقها NativeWind */
const SIZES: Record<string, number> = {
  xs: 12, sm: 14, base: 16, lg: 18, xl: 20, "2xl": 24, "3xl": 30, "4xl": 36, "5xl": 48,
};
const SIZE_RE = /(?:^|\s)text-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|\[(\d+)px\])(?=\s|$)/;
const LEADING_RE = /(?:^|\s)leading-(\d+)(?=\s|$)/;

/** يستخرج حجم الخط (px) من className إن وُجد صنف حجم صريح */
function sizeOf(className: string): number | null {
  const m = SIZE_RE.exec(className);
  if (!m) return null;
  return m[2] ? Number(m[2]) : SIZES[m[1]] ?? null;
}

/** صنف لون غير اللون الافتراضي: لا نغيّره */
const COLOR_RE = /(?:^|\s)text-(?!(?:ink|xs|sm|base|lg|xl|[2-5]xl|center|right|left)(?=\s|$)|\[\d)/;

const InText = createContext(false);
const KeepExplicit = createContext(false);

/** يُبقي الأحجام الصريحة (fontSize) كما كُتبت داخل هذا الجزء: للشاشات المجمّدة (الصلاة والطقس والقرآن) */
export function KeepSizes({ children }: { children: ReactNode }) {
  return <KeepExplicit.Provider value={true}>{children}</KeepExplicit.Provider>;
}

/** يلفّ شاشة كاملة بـKeepSizes */
export function keepSizes<P extends object>(Screen: (props: P) => ReactNode) {
  return function Kept(props: P) {
    return (
      <KeepSizes>
        <Screen {...props} />
      </KeepSizes>
    );
  };
}

/** مقياس «حجم الخط» من الإعدادات، لما ليس Text (حقول الإدخال وارتفاع الصفوف) */
export function useFontScale(): number {
  return useSettings((s) => s.fontScale ?? 1);
}

type Props = TextProps & { w?: Weight; className?: string; maxScale?: number };

/**
 * نص التطبيق: خط Cairo ولون افتراضي. استخدمه بدل Text من react-native.
 * يطبّق مقياس «حجم الخط» من الإعدادات على حجم الصنف وعلى fontSize الصريح (انظر lib/theme/textScale).
 * `maxScale`: سقف للتكبير حيث المساحة ثابتة (خريطة الأسنان مثلًا).
 */
export function Text({ w = "regular", className = "", style, maxScale, ...rest }: Props) {
  const setting = useFontScale();
  const scale = maxScale ? Math.min(setting, maxScale) : setting;
  const nested = useContext(InText);
  const keepExplicit = useContext(KeepExplicit);

  // تحسينات القراءة خاصة بشاشات العيادة
  const clinic = useBento();
  const dark = useIsDark();
  const ink = useSettings((s) => s.textInk);
  const inkLogo = useSettings((s) => s.textInkLogo);
  const bold = useSettings((s) => s.boldText);
  const readable = clinic && !maxScale;
  const weight: Weight = clinic && bold ? (w === "regular" ? "semi" : "bold") : w;

  let scaled: ReturnType<typeof scaledType> = null;
  let color: string | null = null;
  if (clinic && !dark && ink && ink !== "navy") {
    const own = StyleSheet.flatten(style)?.color;
    // نص داخل نص بلا لون يرث لون أبيه
    if (own !== undefined || (!nested && !COLOR_RE.test(className))) color = swapInk(own, ink, inkLogo);
  }
  if (scale !== 1 || readable) {
    const flat = StyleSheet.flatten(style);
    const leading = LEADING_RE.exec(className);
    scaled = scaledType({
      scale,
      classPx: sizeOf(className),
      classLeading: leading ? Number(leading[1]) * 4 : null,
      fontSize: flat?.fontSize,
      lineHeight: flat?.lineHeight,
      nested,
      keepExplicit,
      readable,
    });
  }

  const node = (
    <RNText
      maxFontSizeMultiplier={1.3}
      {...rest}
      style={scaled || color ? [style, scaled, color ? { color } : null] : style}
      className={`${FAMILY[weight]} text-ink ${className}`}
    />
  );
  return nested ? node : <InText.Provider value={true}>{node}</InText.Provider>;
}
