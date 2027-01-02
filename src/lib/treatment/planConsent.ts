/**
 * موافقة المريض على خطة العلاج. الموافقة تحفظ نسخة من البنود والأسعار مع بصمة (hash).
 * أي تعديل على الخطة (بند جديد/محذوف، سعر، خصم، سنّ، فترة راحة، عنوان) يغيّر البصمة فتُعدّ الموافقة ملغاة
 * (الحالة تُحسب ولا تُخزَّن، فلا يفلت أي مسار تعديل). إنجاز البند أو تغيّر موعده لا يؤثر.
 */
import { consentSigner } from "@/lib/patients/guardian";
import { itemTeeth } from "@/lib/treatment/clinicLink";
import { itemNet } from "@/lib/money/planFinance";
import { restLabel } from "@/lib/treatment/healing";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import type { Patient, PlanConsent, TreatmentPlan } from "@/types";

export type ConsentState = "none" | "valid" | "stale";

export function planHash(plan: TreatmentPlan): string {
  const raw = JSON.stringify([
    plan.title,
    plan.items.map((i) => [i.procedure, [...itemTeeth(i)].sort(), i.cost, i.discount ?? 0, i.rest?.n ?? 0, i.rest?.unit ?? ""]),
  ]);
  let h = 5381;
  for (let k = 0; k < raw.length; k++) h = ((h << 5) + h + raw.charCodeAt(k)) | 0;
  return String(h >>> 0);
}

export function planConsentState(plan: TreatmentPlan): ConsentState {
  if (!plan.consent) return "none";
  return plan.consent.hash === planHash(plan) ? "valid" : "stale";
}

export const CONSENT_STATE_LABEL: Record<ConsentState, string> = {
  none: "لم تؤخذ موافقة",
  valid: "موافقة المريض سارية",
  stale: "أُلغيت الموافقة بسبب تعديل الخطة",
};

const money = (n: number, cur: string) => `${Math.round(n).toLocaleString("en-US")} ${cur}`;

export function planItemsSnapshot(plan: TreatmentPlan): PlanConsent["items"] {
  return plan.items.map((i) => ({ procedure: i.procedure, teeth: itemTeeth(i), net: itemNet(i) }));
}

/** نص الموافقة: الخطة وبنودها وأسعارها */
export function planConsentBody(plan: TreatmentPlan, patient: Patient, ctx: { clinic: string; doctor: string; currency: string }): string {
  const doctor = ctx.doctor ? `د. ${ctx.doctor.replace(/^د\.?\s*/, "")}` : "الطبيب المعالج";
  const signer = consentSigner(patient);
  const who = signer.isGuardian ? `${signer.name} (${signer.label} ${patient.name})` : patient.name;
  const lines = plan.items.map((i, n) => {
    const t = itemTeeth(i);
    const rest = i.rest ? ` — راحة ${restLabel(i.rest)} بعده` : "";
    return `${n + 1}. ${i.procedure}${t.length ? ` (سن ${t.join("،")})` : ""}: ${money(itemNet(i), ctx.currency)}${rest}`;
  });
  const total = plan.items.reduce((a, i) => a + itemNet(i), 0);
  return `أنا ${who} أوافق على خطة العلاج «${plan.title}»${ctx.clinic ? ` لدى ${ctx.clinic}` : ""} على يد ${doctor}، وفق البنود والتكاليف التالية:
${lines.join("\n")}
الإجمالي: ${money(total, ctx.currency)}
شُرحت لي مراحل العلاج وبدائله ومخاطره، وأن التكاليف المذكورة تخصّ هذه الخطة بصيغتها هذه، وأن أي تعديل عليها يستلزم موافقة جديدة.
أقرّ بأنني قرأت هذا النموذج أو شُرح لي بلغة أفهمها، وأتيحت لي فرصة السؤال، ووافقت طوعًا.`;
}

export function buildPlanConsent(plan: TreatmentPlan, body: string, date: string, currency: string, signature?: PlanConsent["signature"]): PlanConsent {
  return {
    at: Date.now(),
    date,
    hash: planHash(plan),
    body,
    items: planItemsSnapshot(plan),
    total: plan.items.reduce((a, i) => a + itemNet(i), 0),
    currency,
    ...(signature ? { signature } : {}),
  };
}

/** سبب منع الدفعة على الخطة (null = مسموح). يعمل فقط حين يفعّل المالك «منع الدفعات قبل الموافقة» */
export function payBlockReason(planId?: string): string | null {
  if (!planId || !useSettings.getState().requirePlanConsent) return null;
  const plan = useClinic.getState().plans.find((p) => p.id === planId);
  if (!plan) return null;
  const st = planConsentState(plan);
  if (st === "valid") return null;
  return st === "stale" ? "عُدّلت الخطة بعد موافقة المريض: خذ موافقة جديدة قبل تسجيل الدفعات." : "خذ موافقة المريض على الخطة قبل تسجيل الدفعات.";
}
