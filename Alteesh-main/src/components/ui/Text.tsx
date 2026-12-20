import { Text as RNText, type TextProps } from "react-native";
import { useSettings } from "@/store/useSettings";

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

/** يستخرج حجم الخط (px) من className إن وُجد صنف حجم صريح */
function sizeOf(className: string): number | null {
  const m = SIZE_RE.exec(className);
  if (!m) return null;
  return m[2] ? Number(m[2]) : SIZES[m[1]] ?? null;
}

type Props = TextProps & { w?: Weight; className?: string };

/**
 * نص التطبيق: خط Cairo ولون افتراضي. استخدمه بدل Text من react-native.
 * يطبّق مقياس «حجم الخط» من الإعدادات على حجم الصنف؛ وأي fontSize صريح في style يبقى كما كتبته.
 */
export function Text({ w = "regular", className = "", style, ...rest }: Props) {
  const scale = useSettings((s) => s.fontScale ?? 1);
  let scaled: { fontSize: number; lineHeight: number } | null = null;
  if (scale !== 1) {
    const px = sizeOf(className);
    if (px) scaled = { fontSize: Math.round(px * scale), lineHeight: Math.round(px * scale * 1.5) };
  }
  return (
    <RNText
      maxFontSizeMultiplier={1.3}
      {...rest}
      style={scaled ? [scaled, style] : style}
      className={`${FAMILY[w]} text-ink ${className}`}
    />
  );
}
