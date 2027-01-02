import { getPrayerTimes, type PrayerSettings } from "@/lib/islamic/prayer";
import type { PrayerKey } from "@/types";

export type PrayerTheme2 = {
  /** تدرّج السماء: أعلى / وسط / أسفل */
  sky: [string, string, string];
  /** ليل: هلال ونجوم. نهار: شمس */
  night: boolean;
  /** موضع الشمس/القمر في المشهد (من 360×300) */
  discX: number;
  discY: number;
  /** نصف قطر الشمس (القمر ثابت) */
  discR: number;
  /** لون قرص الشمس (أو لمعة القمر) */
  sun: string;
  /** سحب أفقية ناعمة، وأشعة، ولون الطيور (null = بلا طيور) */
  clouds: boolean;
  rays: boolean;
  bird: string | null;
  /** ألوان الجبال: بعيدة / وسطى / القمة المظلّلة / وجه القمة المضاء */
  ridgeFar: string;
  ridgeMid: string;
  peak: string;
  peakLight: string;
  /** التلال القريبة والأشجار والنهر */
  hill: string;
  pine: string;
  water: string;
  /** أرضية المشهد = لون اللوح السفلي (ليلتحما دون حدّ) */
  ground: string;
  /** لون عنوان الترويسة وتاريخها فوق السماء */
  ink: string;
  /** البطاقة العلوية: خلفية ونص */
  card: string;
  cardInk: string;
  /** لون التمييز (النقطة الحية، الأيقونة الفعّالة، الزر) */
  accent: string;
};

export const PRAYER_THEMES_2: Record<PrayerKey, PrayerTheme2> = {
  // الفجر: سماء زرقاء داكنة يلوّنها ضوء وردي خفيف عند الأفق وهلال يغيب
  fajr: {
    sky: ["#101f4d", "#2a468a", "#a77fa8"],
    night: true,
    discX: 262,
    discY: 118,
    discR: 30,
    sun: "#f4f1ff",
    clouds: false,
    rays: false,
    bird: null,
    ridgeFar: "#4a5f9e",
    ridgeMid: "#2f4c8e",
    peak: "#1f3f7a",
    peakLight: "#3f6bb4",
    hill: "#1c3a6c",
    pine: "#0f2a52",
    water: "#2b4f8e",
    ground: "#14274b",
    ink: "#ffffff",
    card: "rgba(255,255,255,0.14)",
    cardInk: "#ffffff",
    accent: "#4f9bff",
  },
  // الشروق: مطابق للمرجع النهاري: سماء زرقاء فاتحة تتدرّج إلى خوخي فبرتقالي وشمس كبيرة بين جرفين
  sunrise: {
    sky: ["#a6d6f0", "#fbd9a8", "#f7a860"],
    night: false,
    discX: 202,
    discY: 166,
    discR: 50,
    sun: "#fde9a0",
    clouds: true,
    rays: true,
    bird: "#b4552f",
    ridgeFar: "#e0a06a",
    ridgeMid: "#b4552f",
    peak: "#8f3f2e",
    peakLight: "#c9683f",
    hill: "#2b4560",
    pine: "#1d3350",
    water: "#2d4a68",
    ground: "#1b3152",
    ink: "#10315a",
    card: "#ffffff",
    cardInk: "#10315a",
    accent: "#f26a21",
  },
  // الظهر: سماء زرقاء صافية وشمس عالية وجبال زرقاء باردة
  dhuhr: {
    sky: ["#4aa8e8", "#8ccff3", "#d3edf9"],
    night: false,
    discX: 190,
    discY: 92,
    discR: 34,
    sun: "#fff3b0",
    clouds: true,
    rays: false,
    bird: "#ffffff",
    ridgeFar: "#9ccbe2",
    ridgeMid: "#5d9cc2",
    peak: "#3f7fa8",
    peakLight: "#74b4d8",
    hill: "#2c6b8e",
    pine: "#1b4a6b",
    water: "#3d86ad",
    ground: "#173a5c",
    ink: "#0f2d52",
    card: "#ffffff",
    cardInk: "#0f2d52",
    accent: "#2b8de0",
  },
  // العصر: سماء زرقاء تميل إلى الذهبي وشمس مائلة وجبال عنبرية
  asr: {
    sky: ["#62b3e6", "#f3dcb0", "#f2b565"],
    night: false,
    discX: 232,
    discY: 138,
    discR: 40,
    sun: "#ffe39a",
    clouds: true,
    rays: false,
    bird: "#9c5a3c",
    ridgeFar: "#e6b283",
    ridgeMid: "#c27a4a",
    peak: "#9c5a3c",
    peakLight: "#d99362",
    hill: "#33506a",
    pine: "#223c58",
    water: "#35607f",
    ground: "#1c3354",
    ink: "#0f2d52",
    card: "#ffffff",
    cardInk: "#0f2d52",
    accent: "#f08a24",
  },
  // المغرب: غروب بنفسجي-برتقالي وشمس كبيرة تغيب خلف الجبال
  maghrib: {
    sky: ["#4d3a7a", "#e9705c", "#fcb35c"],
    night: false,
    discX: 262,
    discY: 186,
    discR: 54,
    sun: "#ffd27a",
    clouds: true,
    rays: true,
    bird: null,
    ridgeFar: "#b8506a",
    ridgeMid: "#7b2f4e",
    peak: "#5c2748",
    peakLight: "#9a4458",
    hill: "#3a2a5a",
    pine: "#2a1f4a",
    water: "#7a456f",
    ground: "#241a46",
    ink: "#ffffff",
    card: "#ffffff",
    cardInk: "#3a1f4e",
    accent: "#ff7a3d",
  },
  // العشاء: مطابق للمرجع الليلي: أزرق كحلي ونجوم وهلال أبيض وجبال زرقاء
  isha: {
    sky: ["#16305a", "#1e4170", "#2a5a94"],
    night: true,
    discX: 262,
    discY: 112,
    discR: 30,
    sun: "#ffffff",
    clouds: false,
    rays: false,
    bird: null,
    ridgeFar: "#2c5f9f",
    ridgeMid: "#1f4c8e",
    peak: "#2a62ac",
    peakLight: "#4a8ad6",
    hill: "#1a3a6c",
    pine: "#0e2a55",
    water: "#1f4a86",
    ground: "#14284d",
    ink: "#ffffff",
    card: "rgba(255,255,255,0.14)",
    cardInk: "#ffffff",
    accent: "#2f7de8",
  },
};

/**
 * مفتاح سماء الآن: الصلاة القادمة، إلا بين الفجر والشروق فتظهر سماء الفجر الوردية.
 * (nextPrayer لا يعيد الشروق لأنه ليس من الخمس.)
 */
export function skyKey2(now: Date, s: PrayerSettings, nextKey: PrayerKey): PrayerKey {
  const t = getPrayerTimes(now, s);
  const n = now.getTime();
  return n >= t.fajr.getTime() && n < t.sunrise.getTime() ? "sunrise" : nextKey;
}
