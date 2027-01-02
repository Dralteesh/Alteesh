/**
 * زيارة النمط بخطوات أقل (دوال نقية بلا React ولا مخازن، قابلة للاختبار):
 * - قالب زيارة جاهز لكل نمط يُبنى من آخر زيارة (المرحلة التالية + آخر اختيارات الطبيب).
 * - تذكّر آخر الاختيارات (سلك، نظام/قياس الزرعة، ...) مشتقًّا من المواعيد المنجزة، دون تخزين جديد.
 * - اقتراح متابعة النمط عند «إنهاء الزيارة» (يُحجز بزر واحد؛ التاريخ قابل للتعديل في نموذج الموعد).
 */
import { addDays } from "@/lib/common/dates";
import { ALL_TYPE_KEYS, procedureTypes, type PatientTypeKey } from "@/lib/patients/patientType";
import { fluorideSuggestion, isChild } from "@/lib/dental/pedoCare";
import type { Appointment, ApptExtra, ClinicSession } from "@/types";

export const ORTHO_WORKS = ["تبديل سلك", "ربط", "تفعيل", "تركيب جهاز", "إزالة براكيت", "جهاز تثبيت"];
export const IMPLANT_STAGES = ["جراحة", "كشف اندماج", "طبعة", "تركيب دعامة", "تركيب تاج", "متابعة"];
export const ENDO_STAGES = ["فتح وتنظيف", "حشو قنوات", "ترميم نهائي", "متابعة"];
export const CROWN_STAGES = ["تحضير وطبعة", "تجربة", "تركيب نهائي"];
export const PEDO_WORKS = ["فلورايد", "سدّ وقائي", "حشوة لبنية", "قلع لبني"];

const sortKey = (a: Appointment) => `${a.date}T${a.startTime}`;
const visited = (a: Appointment) => a.status === "done" || a.status === "arrived" || !!a.visitDone;
const later = (d: string, today: string) => (d < today ? today : d);

/** يحذف المفاتيح الفارغة لئلا تُحفظ قيم undefined في إعدادات الموعد */
function compact<T extends object>(o: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== "") out[k] = v;
  return out as T;
}

/** إعدادات النمط في أحدث موعد منجز (لمريض واحد أو لكل المرضى) */
function lastWith(appts: Appointment[], type: PatientTypeKey, patientId?: string): Record<string, unknown> | undefined {
  let best: Appointment | undefined;
  for (const a of appts) {
    if (!visited(a) || !a.extra?.[type]) continue;
    if (patientId && a.patientId !== patientId) continue;
    if (!best || sortKey(a) > sortKey(best)) best = a;
  }
  return best?.extra?.[type] as Record<string, unknown> | undefined;
}

export type Remembered = { wire?: string; elastics?: string; nextWeeks?: number; system?: string; size?: string; canals?: string };

/**
 * آخر اختيارات الطبيب للنمط: يُفضَّل آخر موعد لهذا المريض، ثم آخر موعد لأي مريض
 * (للسلك ونظام/قياس الزرعة وفترة الزيارة القادمة فقط). المطاطات والقنوات خاصة بالمريض.
 */
export function remembered(appts: Appointment[], type: PatientTypeKey, patientId: string): Remembered {
  const mine = lastWith(appts, type, patientId) ?? {};
  const all = lastWith(appts, type) ?? {};
  const out: Record<string, unknown> = {};
  const take = (k: string, doctorWide: boolean) => {
    const v = mine[k] ?? (doctorWide ? all[k] : undefined);
    if (v !== undefined && v !== "") out[k] = v;
  };
  if (type === "ortho") {
    take("wire", true);
    take("elastics", false);
    take("nextWeeks", true);
  } else if (type === "implant") {
    take("system", true);
    take("size", true);
  } else if (type === "endo") {
    take("canals", false);
  }
  return out as Remembered;
}

function nextStage(list: string[], last: string | undefined, wrap: boolean): string {
  const i = last ? list.indexOf(last) : -1;
  if (i < 0) return list[0];
  if (i >= list.length - 1) return wrap ? list[0] : list[list.length - 1];
  return list[i + 1];
}

/** المرحلة من اسم الإجراء إن لم تُحفظ في الإعدادات (مثل «زرع - طبعة») */
export function stageIn(list: string[], procedure: string): string | undefined {
  return list.find((s) => procedure.includes(s));
}

export type TypeTemplate = { type: PatientTypeKey; label: string; procedure: string; durationMin: number; extra: ApptExtra };

/** قالب زيارة جاهز للنمط: المرحلة/العمل التالي بعد آخر زيارة منجزة لهذا المريض + آخر الاختيارات */
export function typeTemplate(type: PatientTypeKey, appts: Appointment[], patientId: string): TypeTemplate {
  const mem = remembered(appts, type, patientId);
  const last = lastWith(appts, type, patientId);
  const lastStageVal = last?.stage as string | undefined;
  const lastWorkVal = last?.work as string | undefined;

  switch (type) {
    case "ortho": {
      const work = !lastWorkVal ? "تركيب جهاز" : lastWorkVal === "إزالة براكيت" ? "جهاز تثبيت" : "تفعيل";
      return {
        type,
        label: `تقويم: ${work}`,
        procedure: `تقويم - ${work}`,
        durationMin: 20,
        extra: { ortho: compact({ work, wire: mem.wire, elastics: mem.elastics, nextWeeks: mem.nextWeeks }) },
      };
    }
    case "implant": {
      const stage = nextStage(IMPLANT_STAGES, lastStageVal, false);
      return {
        type,
        label: `زرع: ${stage}`,
        procedure: `زرع - ${stage}`,
        durationMin: stage === "جراحة" ? 90 : 45,
        extra: { implant: compact({ stage, system: mem.system, size: stage === "جراحة" ? mem.size : undefined }) },
      };
    }
    case "endo": {
      const stage = nextStage(ENDO_STAGES, lastStageVal, false);
      return { type, label: `عصب: ${stage}`, procedure: `عصب - ${stage}`, durationMin: 60, extra: { endo: compact({ stage, canals: mem.canals }) } };
    }
    case "crowns": {
      const stage = nextStage(CROWN_STAGES, lastStageVal, true);
      return { type, label: `تيجان: ${stage}`, procedure: `تاج - ${stage}`, durationMin: 45, extra: { crowns: { stage } } };
    }
    default:
      return { type: "pedo", label: "أطفال: فلورايد", procedure: "فلورايد وسدّ وقائي", durationMin: 20, extra: { pedo: { work: "فلورايد" } } };
  }
}

// ---------------------------------------------------------------- متابعة النمط عند إنهاء الزيارة

const IMPLANT_NEXT: Record<string, { stage: string; days: number }> = {
  "كشف اندماج": { stage: "طبعة", days: 7 },
  "طبعة": { stage: "تركيب دعامة", days: 14 },
  "تركيب دعامة": { stage: "تركيب تاج", days: 14 },
  "تركيب تاج": { stage: "متابعة", days: 30 },
};
const ENDO_NEXT: Record<string, { stage: string; days: number }> = {
  "فتح وتنظيف": { stage: "حشو قنوات", days: 7 },
  "حشو قنوات": { stage: "ترميم نهائي", days: 7 },
  "ترميم نهائي": { stage: "متابعة", days: 180 },
};
const CROWN_NEXT: Record<string, { stage: string; days: number }> = {
  "تحضير وطبعة": { stage: "تجربة", days: 14 },
  "تجربة": { stage: "تركيب نهائي", days: 7 },
};

export type TypeFollowUp = { key: string; type: PatientTypeKey; procedure: string; due: string; hint: string; extra?: ApptExtra };

const PEDO_RX = /فلورايد|فلوريد|سد|سدّ|sealant|fluoride/i;

/** أنواع الزيارة: من إعدادات الموعد ومن اسم الإجراء (الأطفال: إعدادات الموعد أو فلورايد/سدّ لمن عمره أقل من 13) */
export function visitTypes(appt: Appointment, birthYear: number | undefined, nowYear = new Date().getFullYear()): PatientTypeKey[] {
  const set = new Set<PatientTypeKey>(procedureTypes(appt.procedure));
  for (const k of ALL_TYPE_KEYS) if (appt.extra?.[k]) set.add(k);
  if (birthYear && nowYear - birthYear < 13 && PEDO_RX.test(`${appt.procedure} ${appt.extra?.pedo?.work ?? ""}`)) set.add("pedo");
  return ALL_TYPE_KEYS.filter((k) => set.has(k));
}

/**
 * المتابعة المقترحة بعد زيارة نمط: تقويم (بعد 4–6 أسابيع)، مراحل الزرع/العصب/التيجان، فلورايد كل 6 أشهر.
 * لا يُقترح شيء إن وُجد للمريض موعد قادم من النمط نفسه. جراحة الزرع تُحجز متابعاتها تلقائيًا (لا اقتراح هنا).
 */
export function typeFollowUps(i: { appt: Appointment; birthYear?: number; appts: Appointment[]; today: string; nowYear?: number; sessions?: ClinicSession[] }): TypeFollowUp[] {
  const { appt, today } = i;
  // د4: أي زيارة لطفل (أقل من 13) تقترح الفلورايد/السدّ ولو كانت لإجراء آخر
  const base = visitTypes(appt, i.birthYear, i.nowYear);
  const types = isChild(i.birthYear, i.nowYear) ? ALL_TYPE_KEYS.filter((k) => k === "pedo" || base.includes(k)) : base;
  const hasFuture = (t: PatientTypeKey) =>
    i.appts.some(
      (a) =>
        a.patientId === appt.patientId &&
        a.id !== appt.id &&
        a.status === "scheduled" &&
        a.date >= today &&
        (procedureTypes(a.procedure).includes(t) || !!a.extra?.[t] || (t === "pedo" && PEDO_RX.test(a.procedure))),
    );
  const out: TypeFollowUp[] = [];

  for (const t of types) {
    if (hasFuture(t)) continue;
    if (t === "ortho") {
      const work = appt.extra?.ortho?.work ?? ORTHO_WORKS.find((w) => appt.procedure.includes(w));
      if (work === "إزالة براكيت" || work === "جهاز تثبيت") continue;
      const weeks = appt.extra?.ortho?.nextWeeks ?? 5;
      out.push({ key: "ortho", type: t, procedure: "تقويم - مراجعة", due: later(addDays(appt.date, weeks * 7), today), hint: `بعد ${weeks} أسابيع`, extra: { ortho: { work: "تفعيل" } } });
    } else if (t === "implant" || t === "endo" || t === "crowns") {
      const list = t === "implant" ? IMPLANT_STAGES : t === "endo" ? ENDO_STAGES : CROWN_STAGES;
      const table = t === "implant" ? IMPLANT_NEXT : t === "endo" ? ENDO_NEXT : CROWN_NEXT;
      const stage = (appt.extra?.[t] as { stage?: string } | undefined)?.stage ?? stageIn(list, appt.procedure);
      const next = stage ? table[stage] : undefined;
      if (!next) continue;
      const prefix = t === "implant" ? "زرع" : t === "endo" ? "عصب" : "تاج";
      const stageExtra: ApptExtra = t === "implant" ? { implant: { stage: next.stage } } : t === "endo" ? { endo: { stage: next.stage } } : { crowns: { stage: next.stage } };
      out.push({ key: t, type: t, procedure: `${prefix} - ${next.stage}`, due: later(addDays(appt.date, next.days), today), hint: `المرحلة التالية بعد ${next.days} يومًا`, extra: stageExtra });
    } else if (t === "pedo") {
      const fl = fluorideSuggestion({ appt, sessions: i.sessions ?? [], today });
      out.push({ key: "pedo", type: t, procedure: "فلورايد وسدّ وقائي", due: fl.due, hint: fl.hint, extra: { pedo: { work: "فلورايد" } } });
    }
  }
  return out;
}

/** قراءة آمنة لإعدادات النمط الممرَّرة كنص JSON في معاملات المسار */
export function parseExtraParam(s: string | undefined): ApptExtra {
  if (!s) return {};
  try {
    const v: unknown = JSON.parse(s);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as ApptExtra) : {};
  } catch {
    return {};
  }
}

/** مثال يظهر في حقل «ملاحظة الزيارة» حسب نمط الزيارة (أ12)؛ الافتراضي لزيارة بلا نمط */
export const VISIT_NOTE_HINT: Record<PatientTypeKey | "default", string> = {
  ortho: "مثال: السلك والمطاطات، تعاون المريض، ما يلزم الزيارة القادمة",
  implant: "مثال: ثبات الزرعة، النزف والخياطة، التعليمات المعطاة",
  endo: "مثال: الأقنية وطول العمل، مادة الحشو المؤقت، الألم",
  crowns: "مثال: اللون والملاءمة، الإطباق، ملاحظات المخبر",
  pedo: "مثال: تعاون الطفل، ما أُنجز، نصيحة لولي الأمر",
  default: "اكتب أو أملِ ما حدث في الزيارة",
};

/** نص المثال لزيارة: أول نمط ينطبق عليها، وإلا الافتراضي */
export const visitNoteHint = (types: PatientTypeKey[]): string => VISIT_NOTE_HINT[types[0] ?? "default"];
