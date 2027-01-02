/** معرض أشعة العصب لكل سن (هـ5): قبل / أثناء / بعد. دوال نقية؛ لا تغيير في شكل الصور المحفوظة، المرحلة تُستنتج من التعليق ثم من الترتيب الزمني. */
import type { PatientPhoto } from "@/lib/patients/photoModel";

export type XrayStage = "before" | "during" | "after";
export const XRAY_STAGES: { key: XrayStage; label: string }[] = [
  { key: "before", label: "قبل" },
  { key: "during", label: "أثناء" },
  { key: "after", label: "بعد" },
];
/** تعليقات جاهزة في نموذج الصورة (تُستنتج منها المرحلة بلا حقل جديد) */
export const XRAY_CAPTIONS: Record<XrayStage, string> = { before: "قبل العلاج", during: "أثناء العلاج", after: "بعد الحشو" };

const RX: Record<XrayStage, RegExp> = {
  before: /قبل|before|تشخيص/i,
  during: /أثناء|اثناء|خلال|قياس|تحضير|مبرد|during|wl/i,
  after: /بعد|حشو نهائي|نهائي|after|final/i,
};

/** مرحلة صورة من تعليقها إن صرّح به (الأولوية: قبل، أثناء، بعد) */
export function stageFromCaption(caption: string | undefined): XrayStage | undefined {
  if (!caption) return undefined;
  return (["before", "during", "after"] as const).find((k) => RX[k].test(caption));
}

/** صور العصب ذات السن: أشعة أو صور من نمط العصب، ولها رقم سن */
export function endoToothPhotos(all: PatientPhoto[], patientId: string): PatientPhoto[] {
  return all.filter((p) => p.patientId === patientId && !!p.tooth && (p.type === "endo" || p.kind === "xray"));
}

export type ToothXrays = { tooth: string; stages: Record<XrayStage, PatientPhoto[]>; count: number };

const newest = (a: PatientPhoto, b: PatientPhoto) => (a.takenAt === b.takenAt ? b.createdAt - a.createdAt : a.takenAt < b.takenAt ? 1 : -1);

/**
 * تجميع حسب السن. صورة بتعليق صريح تأخذ مرحلته؛ الباقي (بلا تعليق): الأقدم «قبل» والأحدث «بعد»
 * والبقية «أثناء»، وصورة وحيدة بلا تعليق «قبل». الأحدث أولًا داخل كل مرحلة. الأسنان مرتبة برقمها.
 */
export function groupByTooth(list: PatientPhoto[]): ToothXrays[] {
  const byTooth = new Map<string, PatientPhoto[]>();
  for (const p of list) {
    if (!p.tooth) continue;
    const a = byTooth.get(p.tooth);
    if (a) a.push(p);
    else byTooth.set(p.tooth, [p]);
  }
  return [...byTooth.entries()]
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([tooth, ps]) => {
      const stages: Record<XrayStage, PatientPhoto[]> = { before: [], during: [], after: [] };
      const untagged: PatientPhoto[] = [];
      for (const p of ps) {
        const s = stageFromCaption(p.caption);
        if (s) stages[s].push(p);
        else untagged.push(p);
      }
      const asc = [...untagged].sort((a, b) => -newest(a, b));
      asc.forEach((p, i) => {
        const s: XrayStage = i === 0 ? "before" : i === asc.length - 1 ? "after" : "during";
        stages[s].push(p);
      });
      for (const k of ["before", "during", "after"] as const) stages[k].sort(newest);
      return { tooth, stages, count: ps.length };
    });
}
