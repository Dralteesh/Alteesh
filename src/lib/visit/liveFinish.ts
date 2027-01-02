/**
 * «الجلسة الجارية» — الدفعة 7: الخطوة التالية عند الإنهاء. دوال نقية بلا React ولا مخازن (قابلة للاختبار).
 *  1) `liveDetail` (في liveDetail.ts لتجنّب الدوران مع visitPlan): ما كُتب في بطاقات الجلسة يُلحق بملاحظة الجلسة المنجزة عند الإنهاء.
 *  2) `crownLabDrafts`: لون/مادة التاج المكتوبان في الجلسة ← مسودة طلب مخبر (انطباع، لم يُرسل) إن لم يوجد طلب مفتوح للسن.
 *  3) `visitNextSteps`: متابعة الخطة والنمط والمتابعة الدورية في دالة واحدة تستعملها ورقة الإنهاء وبطاقة «الخطوة التالية».
 */
import { autoLabLink } from "@/lib/treatment/labLink";
import { followUpsAfterVisit, ruleMatches, type FollowUpSuggestion } from "@/lib/patients/periodic";
import { CROWN_STAGES, stageIn, typeFollowUps, type TypeFollowUp } from "@/lib/patients/typeVisit";
import { nextPlanFollowUp, type PlanFollowUp } from "@/lib/visit/visitPlan";
import type { Appointment, Patient, ClinicSession, TreatmentPlan } from "@/types";
import type { LabOrder } from "@/types/extras";

// ───────────────────────────── 2) لون التاج ← طلب مخبر

export type CrownLabDraft = {
  patientId: string;
  work: string;
  tooth?: string;
  material?: string;
  shade?: string;
  planId?: string;
  planItemId?: string;
};

const clean = (s: string | undefined): string | undefined => s?.trim() || undefined;

/**
 * مسودات طلبات المخبر التي تُنشأ عند إنهاء زيارة «تحضير وطبعة»: يلزم لون أو مادة مكتوبان في الجلسة،
 * ولا طلب مفتوح (غير مركَّب) للمريض لأيّ من أسنان الموعد (أو أيّ طلب مفتوح إن لم تُحدَّد أسنان)، ولا طلب مربوط بالموعد.
 * طلب لكل سنّ؛ بربط البند عبر `autoLabLink` (بند تاج مطابق وحيد فقط). تُنشأ بحالة «انطباع» (لم يُرسل) فلا يتحرك شيء للمخبر بصمت.
 */
export function crownLabDrafts(appt: Pick<Appointment, "patientId" | "teeth" | "extra" | "procedure">, orders: LabOrder[], plans: TreatmentPlan[]): CrownLabDraft[] {
  const c = appt.extra?.crowns;
  const material = clean(c?.material);
  const shade = clean(c?.shade);
  if (!material && !shade) return [];
  if (CROWN_STAGES[0] !== (c?.stage ?? stageIn(CROWN_STAGES, appt.procedure))) return [];
  if (c?.labOrderId && orders.some((o) => o.id === c.labOrderId)) return [];
  const teeth = appt.teeth ?? [];
  const open = orders.filter((o) => o.patientId === appt.patientId && o.status !== "fitted");
  const covered = (t: string | undefined) => open.some((o) => (t ? o.tooth === t : true));
  const work = material ? `تاج ${material}` : "تاج";
  const targets: (string | undefined)[] = teeth.length ? teeth : [undefined];
  return targets
    .filter((t) => !covered(t))
    .map((t) => ({ patientId: appt.patientId, work, tooth: t, material, shade, ...autoLabLink(plans, appt.patientId, t) }));
}

/** وصف مسودة للبطاقة وورقة الإنهاء: «تاج زركون • A2 • سن 36» */
export const crownLabLine = (d: CrownLabDraft): string => [d.work, d.shade, d.tooth && `سن ${d.tooth}`].filter(Boolean).join(" • ");

// ───────────────────────────── 3) المتابعة التالية

export type NextSteps = { followUps: FollowUpSuggestion[]; typeSuggestions: TypeFollowUp[]; planFollowUp?: PlanFollowUp };

/**
 * المتابعات المقترحة بعد الزيارة بالترتيب نفسه الذي كانت عليه في ورقة الإنهاء: الدورية (قواعد المريض)، ثم النمط (تُخفى إن غطّتها دورية مطابقة)،
 * ثم أقرب بند مفتوح من الخطة **فقط** إن لم تُقترح الأولى ولا الثانية.
 */
export function visitNextSteps(i: {
  patient: Patient;
  appt: Appointment;
  appointments: Appointment[];
  sessions: ClinicSession[];
  plans: TreatmentPlan[];
  doneItemIds: string[];
  today: string;
}): NextSteps {
  const { patient, appt, today } = i;
  const followUps = followUpsAfterVisit(patient, appt.procedure, appt.date, today);
  const typeSuggestions = typeFollowUps({ appt, birthYear: patient.birthYear, appts: i.appointments, today, sessions: i.sessions }).filter((tf) => !followUps.some((f) => ruleMatches(f.rule, tf.procedure)));
  const planFollowUp =
    !followUps.length && !typeSuggestions.length ? nextPlanFollowUp({ plans: i.plans, appointments: i.appointments, patientId: appt.patientId, doneItemIds: i.doneItemIds, visitDate: appt.date, today }) : undefined;
  return { followUps, typeSuggestions, planFollowUp };
}

export type NextLine = { key: string; title: string; hint: string; due?: string };

/** أسطر معاينة «الخطوة التالية» (بطاقة الجلسة): أول اقتراح من كل نوع، والتفصيل والحجز في ورقة الإنهاء */
export function nextLines(n: NextSteps, stages: { label: string; teeth: string[]; dueOn?: string }[] = []): NextLine[] {
  const out: NextLine[] = stages.slice(0, 2).map((s) => ({ key: `stage|${s.label}|${s.teeth.join(",")}`, title: `${s.label}${s.teeth.length ? ` • سن ${s.teeth.join("،")}` : ""}`, hint: "المرحلة التالية من المسار", due: s.dueOn }));
  const t = n.typeSuggestions[0];
  if (t) out.push({ key: `type|${t.key}`, title: t.procedure, hint: t.hint, due: t.due });
  const f = n.followUps[0];
  if (f) out.push({ key: `rule|${f.rule.id}`, title: f.rule.label, hint: "متابعة دورية", due: f.due });
  const p = n.planFollowUp;
  if (p) out.push({ key: `plan|${p.itemId}`, title: `${p.procedure}${p.teeth.length ? ` • سن ${p.teeth.join("،")}` : ""}`, hint: p.targeted ? "من الخطة (تاريخ مستهدف)" : "من الخطة", due: p.due });
  return out;
}

/** بنود الخطة التي ستُعلَّم منجزة بحسب ربط الموعد وحده (للمعاينة قبل ورقة الإنهاء) */
export const linkedItemIds = (appt: Pick<Appointment, "planItemIds">, auto: string[]): string[] => [...new Set([...(appt.planItemIds ?? []), ...auto])];
