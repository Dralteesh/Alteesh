/**
 * تفضيلات الواجهة (ROADMAP 5.7): منطق نقي بلا React ولا تخزين، يغطيه scripts/test-ui-prefs.ts.
 * يشمل: الكثافة، الصفحة الأولى، ترتيب بطاقات العيادة وإخفاؤها، والتبويب الافتراضي للعيادة،
 * وأنماط جاهزة حسب التخصص تضبط كل ذلك مع كتل الرئيسية دفعة واحدة.
 */
import type { BlockId, HomeItem } from "@/store/useHomeLayout";

export type Density = "comfortable" | "compact";
export type StartPage = "home" | "clinic" | "calendar" | "alarms" | "prayer";
export type ClinicTab = "day" | "patients" | "money";
export type ClinicCardId = "next" | "summary";
export type ClinicCardPref = { id: ClinicCardId; hidden: boolean };
export type PresetId = "general" | "ortho" | "implant" | "pedo";

export const DENSITIES: Density[] = ["comfortable", "compact"];
export const START_PAGES: StartPage[] = ["home", "clinic", "calendar", "alarms", "prayer"];
export const CLINIC_TABS: ClinicTab[] = ["day", "patients", "money"];
export const CLINIC_CARD_IDS: ClinicCardId[] = ["next", "summary"];

export const START_LABEL: Record<StartPage, string> = { home: "الرئيسية", clinic: "العيادة", calendar: "التقويم", alarms: "المنبّه", prayer: "الصلاة" };
export const START_ROUTE: Record<Exclude<StartPage, "home">, string> = { clinic: "/clinic", calendar: "/calendar", alarms: "/alarms", prayer: "/prayer" };
export const CLINIC_TAB_LABEL: Record<ClinicTab, string> = { day: "اليوم", patients: "المرضى", money: "المالية" };
export const CLINIC_CARD_LABEL: Record<ClinicCardId, string> = { next: "الموعد القادم", summary: "ملخص اليوم والذمم" };
export const DENSITY_LABEL: Record<Density, string> = { comfortable: "مريحة", compact: "مضغوطة" };

export const defaultClinicCards = (): ClinicCardPref[] => CLINIC_CARD_IDS.map((id) => ({ id, hidden: false }));

/** حشو البطاقة (px): الكثافة المضغوطة تصغّر المسافات فقط، لا الخطوط */
export const densityPad = (d: Density) => (d === "compact" ? 12 : 16);
export const densityGap = (d: Density) => (d === "compact" ? 8 : 12);

/**
 * قياسات الكثافة (px) للواجهتين (الكلاسيكية وbento) كلها في مكان واحد (أ10).
 * «المريحة» = القيم الأصلية حرفيًا، فلا يتغيّر شيء لمن لا يغيّر الإعداد. «المضغوطة» تقلّل المسافات والارتفاعات فقط:
 * الخطوط لا تتغيّر، وأقل ارتفاع للمس يبقى 44 (`touch`).
 */
export type DensityScale = {
  compact: boolean;
  /** المسافة تحت الحقل (mb-3 سابقًا) وتحت عنوانه */
  fieldGap: number;
  labelGap: number;
  /** القسم القابل للطي (كلاسيكي): حشو أفقي/رأسي ومسافة بين الأقسام */
  sectionPadX: number;
  sectionPadY: number;
  sectionGap: number;
  /** هامش الشاشة الكلاسيكية */
  screenPad: number;
  /** bento: حشو البطاقة، فجوة الشبكة، الفجوة بين الكتل */
  tilePadV: number;
  tilePadH: number;
  gridGap: number;
  stackGap: number;
  /** ارتفاع الحقل والزر العادي وصف القائمة */
  fieldMin: number;
  btnMin: number;
  rowMin: number;
  rowPadV: number;
};

export const TOUCH_MIN = 44;

export const densityScale = (d: Density): DensityScale =>
  d === "compact"
    ? { compact: true, fieldGap: 8, labelGap: 4, sectionPadX: 12, sectionPadY: 8, sectionGap: 8, screenPad: 12, tilePadV: 8, tilePadH: 10, gridGap: 6, stackGap: 8, fieldMin: TOUCH_MIN, btnMin: TOUCH_MIN, rowMin: TOUCH_MIN, rowPadV: 4 }
    : { compact: false, fieldGap: 12, labelGap: 6, sectionPadX: 16, sectionPadY: 12, sectionGap: 12, screenPad: 16, tilePadV: 10, tilePadH: 12, gridGap: 8, stackGap: 10, fieldMin: 48, btnMin: 48, rowMin: 52, rowPadV: 8 };

export const pickEnum = <T extends string>(v: unknown, all: readonly T[], fallback: T): T => (all.includes(v as T) ? (v as T) : fallback);

/** يصحّح ما حُفظ: يحذف المجهول والمكرّر ويضيف الجديد في آخر القائمة */
export function normalizeClinicCards(raw: unknown): ClinicCardPref[] {
  const out: ClinicCardPref[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw)) {
    for (const r of raw as Partial<ClinicCardPref>[]) {
      if (!r || !CLINIC_CARD_IDS.includes(r.id as ClinicCardId) || seen.has(r.id as string)) continue;
      seen.add(r.id as string);
      out.push({ id: r.id as ClinicCardId, hidden: !!r.hidden });
    }
  }
  for (const id of CLINIC_CARD_IDS) if (!seen.has(id)) out.push({ id, hidden: false });
  return out;
}

/** ينقل بطاقة خطوة واحدة (dir: -1 للأعلى، 1 للأسفل)؛ خارج الحدود لا يغيّر شيئًا */
export function moveCard(cards: ClinicCardPref[], id: ClinicCardId, dir: -1 | 1): ClinicCardPref[] {
  const i = cards.findIndex((c) => c.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= cards.length) return cards;
  const next = [...cards];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export type Preset = {
  id: PresetId;
  label: string;
  hint: string;
  /** كتل الرئيسية الظاهرة بترتيبها؛ الباقي يُخفى */
  home: BlockId[];
  startPage: StartPage;
  clinicTab: ClinicTab;
  clinicCards: ClinicCardId[];
};

/** مقترح أولي يُضبط بعد رأي الأطباء (ROADMAP 5.7)؛ كل شيء قابل للتعديل لاحقًا يدويًا */
export const PRESETS: Preset[] = [
  {
    id: "general",
    label: "طب أسنان عام",
    hint: "العيادة واليوم أولًا، مع الجدول والمساعد والمنبّهات.",
    home: ["clinic", "day", "week", "smart", "alarms", "prayer", "weather", "docs"],
    startPage: "clinic",
    clinicTab: "day",
    clinicCards: ["next", "summary"],
  },
  {
    id: "ortho",
    label: "تقويم",
    hint: "متابعة مرضى طويلة: الجدول الأسبوعي، وتبويب المرضى مفتوح افتراضيًا.",
    home: ["clinic", "week", "day", "alarms", "docs", "smart"],
    startPage: "clinic",
    clinicTab: "patients",
    clinicCards: ["next", "summary"],
  },
  {
    id: "implant",
    label: "زرع وجراحة",
    hint: "ملخص الذمم قبل الموعد القادم، مع المستندات الأخيرة (أشعة وموافقات).",
    home: ["clinic", "day", "week", "smart", "alarms", "docs", "recent"],
    startPage: "clinic",
    clinicTab: "day",
    clinicCards: ["summary", "next"],
  },
  {
    id: "pedo",
    label: "أطفال",
    hint: "مبسّط: العيادة واليوم والجدول والمنبّهات فقط.",
    home: ["clinic", "day", "week", "alarms", "prayer"],
    startPage: "clinic",
    clinicTab: "day",
    clinicCards: ["next", "summary"],
  },
];

export const presetById = (id: unknown): Preset | undefined => PRESETS.find((p) => p.id === id);

/** يطبّق النمط على كتل الرئيسية: الظاهرة بترتيب النمط ثم المخفية؛ أعراض الكتل وارتفاعاتها تبقى كما اختارها المستخدم */
export function applyHomePreset(items: HomeItem[], preset: Preset): HomeItem[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  const shown = preset.home.flatMap((id) => {
    const it = byId.get(id);
    return it ? [{ ...it, hidden: false }] : [];
  });
  const rest = items.filter((i) => !preset.home.includes(i.id)).map((i) => ({ ...i, hidden: true }));
  return [...shown, ...rest];
}

export function presetClinicCards(preset: Preset): ClinicCardPref[] {
  return normalizeClinicCards(preset.clinicCards.map((id) => ({ id, hidden: false })));
}
