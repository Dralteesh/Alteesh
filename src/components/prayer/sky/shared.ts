import type { Kind } from "@/lib/forecast/weather";
import { FadeIn, FadeOut } from "react-native-reanimated";

export type SkyLayerProps = {
  kind: Kind;
  level: 1 | 2 | 3;
  wind: 0 | 1 | 2;
  night: boolean;
  /** عرض الشاشة وارتفاعها */
  width: number;
  height: number;
  /** نطاق الغيوم العمودي: من أسفل الترويسة إلى خط الأفق (إحداثيات الشاشة) */
  zoneTop: number;
  zoneBottom: number;
  /** سحب خفيفة هادئة في السماء الصافية (كما في تصميم الصلاة الأصلي) */
  ambient?: boolean;
  /** طيور تعبر السماء الصافية نهارًا */
  birds?: boolean;
};

export const cleanId = (s: string) => s.replace(/[^a-zA-Z0-9]/g, "");

/** مولّد عشوائي ثابت: نفس الحالة ترسم نفس المشهد دائمًا (لا وميض عند إعادة التركيب) */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SEED: Record<Kind, number> = { clear: 11, partly: 23, cloudy: 37, fog: 41, drizzle: 53, rain: 67, snow: 79, storm: 97 };
/** مضاعف سرعة الانجراف بحسب الرياح */
export const WIND_F = [1, 1.9, 3.4] as const;

export const ENTER = FadeIn.duration(1400);
export const EXIT = FadeOut.duration(1000);
