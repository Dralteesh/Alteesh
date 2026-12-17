/**
 * قوائم جاهزة لتسجيل أمراض المريض وأدويته بالنقر (للسكرتيرة/الممرضة): تُكتب في نص «التنبيهات الطبية»
 * ويقرؤها فحص الوصفات (alerts.ts / rxSafety.ts). دوال نقية.
 */
import type { AlertFlag } from "@/types";

export type MedItem = { text: string; flag?: AlertFlag };
export type MedGroup = { title: string; items: MedItem[] };

export const DISEASES: MedGroup = {
  title: "أمراض مزمنة",
  items: [
    { text: "سكري", flag: "diabetes" },
    { text: "ضغط", flag: "hypertension" },
    { text: "مرض قلب", flag: "heart" },
    { text: "ربو", flag: "asthma" },
    { text: "مرض كلوي", flag: "kidney" },
    { text: "مرض كبد" },
    { text: "اضطراب نزف", flag: "bleeding" },
    { text: "حامل", flag: "pregnant" },
    { text: "مرضعة", flag: "pregnant" },
    { text: "التهاب كبد وبائي", flag: "infectious" },
    { text: "صرع" },
    { text: "غدة درقية" },
    { text: "هشاشة عظام (بيسفوسفونات)" },
  ],
};

export const MEDS: MedGroup[] = [
  {
    title: "أدوية تمييع الدم",
    items: [
      { text: "وارفارين (كومادين)", flag: "anticoagulant" },
      { text: "ريفاروكسابان (زارلتو)", flag: "anticoagulant" },
      { text: "أبيكسابان (إليكويس)", flag: "anticoagulant" },
      { text: "كلوبيدوجريل (بلافيكس)", flag: "anticoagulant" },
      { text: "أسبرين يومي", flag: "anticoagulant" },
    ],
  },
  {
    title: "ضغط وقلب",
    items: [
      { text: "كابتوبريل" },
      { text: "إنالابريل" },
      { text: "راميبريل" },
      { text: "لوسارتان" },
      { text: "فالسارتان" },
      { text: "أملوديبين" },
      { text: "بيزوبرولول" },
      { text: "أتينولول" },
      { text: "فوروسيميد (لازيكس)" },
      { text: "ديجوكسين" },
    ],
  },
  {
    title: "سكري",
    items: [{ text: "ميتفورمين" }, { text: "جليميبريد (أماريل)" }, { text: "جليكلازيد (دايميكرون)" }, { text: "أنسولين" }],
  },
  {
    title: "أدوية أخرى",
    items: [{ text: "بريدنيزولون (كورتيزون)" }, { text: "ليثيوم" }, { text: "ميثوتريكسات" }, { text: "ثيوفيلين" }, { text: "ليفوثيروكسين" }],
  },
];

const SEP = /[،,\n]+/;
const parts = (text: string) => text.split(SEP).map((s) => s.trim()).filter(Boolean);

export const hasItem = (text: string, item: MedItem): boolean => parts(text).includes(item.text);

/** يضيف البند للنص أو يحذفه منه، ويعدّل التصنيف المرتبط به (إن وُجد) */
export function toggleItem(text: string, flags: AlertFlag[], item: MedItem): { text: string; flags: AlertFlag[] } {
  const on = hasItem(text, item);
  const ps = on ? parts(text).filter((p) => p !== item.text) : [...parts(text), item.text];
  let fl = flags;
  if (item.flag) {
    // لا نحذف التصنيف إن بقي بند آخر محدد يعتمد عليه
    const still = [DISEASES, ...MEDS].flatMap((g) => g.items).some((i) => i.flag === item.flag && i.text !== item.text && ps.includes(i.text));
    if (!on && !fl.includes(item.flag)) fl = [...fl, item.flag];
    if (on && !still) fl = fl.filter((f) => f !== item.flag);
  }
  return { text: ps.join("، "), flags: fl };
}
