/**
 * تخطيط إنهاء الزيارة كدالة نقية: تأخذ لقطة من الحالة وتُرجع «ما يجب فعله» دون لمس أي مخزن.
 * visitFlow.completeVisit تنفّذ الخطة على المخازن. الفصل يسمح باختبار المنطق خارج التطبيق (scripts/test-visit.ts).
 */
import { isPlanProcedure, priceForProcedure } from "@/lib/clinicLink";
import { toISO } from "@/lib/dates";
import { uid } from "@/lib/id";
import type { NextStep } from "@/lib/workflows";
import type { Appointment, ForeignAmount, PlanItem, TreatmentPlan } from "@/types";
import type { InstallPlan, OrthoCase, PriceItem } from "@/types/extras";

export type NextProposal = { fromItemId: string; step: NextStep; teeth: string[] };

/** أطول ملاحظة زيارة تُحفظ (حرفًا) */
export const VISIT_NOTE_MAX = 1000;

/** ينظّف ملاحظة الزيارة: يقصّ الفراغات والطول، وفارغة ← undefined */
export function cleanVisitNote(s: string | undefined): string | undefined {
  const t = (s ?? "").trim().slice(0, VISIT_NOTE_MAX).trim();
  return t || undefined;
}

/** يضيف ملاحظة لنص موجود في سطر جديد دون مسح ما كُتب سابقًا */
export const appendNote = (base: string | undefined, add: string): string => (base?.trim() ? `${base.trimEnd()}\n${add}` : add);

const appendNoteIf = (base: string, note: string | undefined): string => (note ? appendNote(base, note) : base);

export type VisitOptions = {
  /** ملاحظة الزيارة (إملاء أو كتابة): تُحفظ مع الموعد، وأول جلسة منجزة، وسجل زيارة التقويم، وجلسة النمط إن وُجدت */
  note?: string;
  /** بنود الخطة التي أُنجزت في هذه الزيارة */
  itemIds: string[];
  /** مبلغ مقبوض الآن: amount بعملة العيادة، وforeign إن أُدخل بالدولار */
  payment?: { amount: number; foreign?: ForeignAmount };
  paymentNote?: string;
  /** خطة العلاج التي تُسجَّل عليها الدفعة */
  paymentPlanId?: string;
  /**
   * ب5: تسديد قسط من خطة تقسيط المريض في هذه الزيارة (بسؤال واحد في ورقة الإنهاء).
   * إن أُدخل مبلغ مقبوض يدويًا فهو الذي يُسجَّل ويُهمل القسط، لئلا يُحسب المبلغ مرتين.
   */
  installment?: { planId: string; itemId: string };
  /** المراحل التالية المقبولة */
  accept?: NextProposal[];
  date?: string;
};

export type VisitResult = { completed: number; payment: number; nextAdded: number };

export type VisitState = {
  appointments: Appointment[];
  plans: TreatmentPlan[];
  orthoCases: OrthoCase[];
  priceList: PriceItem[];
  usdRate: number;
  /** خطط التقسيط (اختياري: غيابها يعني لا أقساط) */
  installPlans?: InstallPlan[];
};

export type VisitPlan = {
  date: string;
  /** بنود تُنجَز (كل بند مرة واحدة ولم يكن منجزًا) */
  complete: { planId: string; itemId: string; /** ملاحظة الزيارة تُرفق بأول جلسة فقط لئلا تتكرر */ note?: string }[];
  /** زيارة تقويم تُضاف لملف الحالة (visits الكاملة بعد الإضافة) */
  ortho?: { patientId: string; visits: NonNullable<OrthoCase["visits"]> };
  /** جلسة بلا تكلفة عند غياب بنود وتوفر إعدادات نوع */
  session?: { patientId: string; date: string; procedure: string; tooth?: string; notes: string; cost: number };
  payment?: { patientId: string; date: string; amount: number; foreign?: ForeignAmount; note: string; planId?: string; apptId: string };
  /** القسط الذي يُعلَّم مسدَّدًا بعد تسجيل الدفعة (تُربط به لاحقًا للتراجع) */
  installment?: { planId: string; itemId: string; paidOn: string };
  nextItems?: { patientId: string; items: Omit<PlanItem, "id" | "done" | "sessionId">[] };
  apptPatch: Partial<Appointment>;
  result: VisitResult;
};

export function planVisit(state: VisitState, apptId: string, opt: VisitOptions, genId: () => string = uid, today: () => string = () => toISO(new Date())): VisitPlan | null {
  const appt = state.appointments.find((a) => a.id === apptId);
  if (!appt) return null;
  // زيارة أُنهيت سابقًا (ضغطة مزدوجة مثلًا): لا شيء يتكرر، فالدفعة والجلسة والمراحل ليست آمنة التكرار
  if (appt.visitDone) return null;
  const date = opt.date ?? appt.date ?? today();
  const note = cleanVisitNote(opt.note);

  // 1) بنود الخطة: كل معرّف مرة واحدة، ولا يُنجَز ما أُنجز سابقًا
  const complete: VisitPlan["complete"] = [];
  const seen = new Set<string>();
  for (const id of opt.itemIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const plan = state.plans.find((p) => p.items.some((i) => i.id === id));
    const item = plan?.items.find((i) => i.id === id);
    if (plan && item && !item.done) complete.push({ planId: plan.id, itemId: id, ...(note && !complete.length ? { note } : {}) });
  }

  // 2) إعدادات النوع
  const ex = appt.extra;
  let ortho: VisitPlan["ortho"];
  if (ex?.ortho?.work) {
    const cur = state.orthoCases.find((o) => o.patientId === appt.patientId);
    const done = [ex.ortho.work, ex.ortho.wire && `سلك ${ex.ortho.wire}`, ex.ortho.elastics && `مطاطات ${ex.ortho.elastics}`].filter(Boolean).join(" • ");
    const next = ex.ortho.nextWeeks ? `بعد ${ex.ortho.nextWeeks} أسابيع` : undefined;
    ortho = { patientId: appt.patientId, visits: [...(cur?.visits ?? []), { id: genId(), date, done, next, ...(note ? { note } : {}) }] };
  }
  let session: VisitPlan["session"];
  const hasExtra = !!(ex?.implant?.stage || ex?.endo?.stage || ex?.crowns?.stage || ex?.pedo?.work || ex?.ortho?.work);
  if (complete.length === 0 && hasExtra && isPlanProcedure(appt.procedure)) {
    const detail = [ex?.implant?.stage, ex?.implant?.system, ex?.implant?.size, ex?.endo?.stage, ex?.crowns?.stage, ex?.pedo?.work].filter(Boolean).join(" • ");
    session = {
      patientId: appt.patientId,
      date,
      procedure: appt.procedure,
      tooth: appt.teeth?.length ? appt.teeth.join("،") : undefined,
      notes: appendNoteIf(detail ? `من الموعد: ${detail}` : "من الموعد", note),
      cost: 0,
    };
  }

  // 3) الدفعة
  let payment: VisitPlan["payment"];
  if (opt.payment && opt.payment.amount > 0) {
    payment = {
      patientId: appt.patientId,
      date,
      amount: opt.payment.amount,
      foreign: opt.payment.foreign,
      note: opt.paymentNote?.trim() || "دفعة عند الزيارة",
      planId: opt.paymentPlanId,
      apptId: appt.id,
    };
  }

  // 3ب) قسط التقسيط: يُسجَّل كدفعة ويُعلَّم مسدَّدًا، بشرط أن يخص مريض الموعد ولم يُسدَّد قبلًا
  let installment: VisitPlan["installment"];
  if (opt.installment && !payment) {
    const ip = state.installPlans?.find((p) => p.id === opt.installment!.planId && p.patientId === appt.patientId);
    const it = ip?.items.find((i) => i.id === opt.installment!.itemId);
    if (ip && it && !it.paidOn && it.amount > 0) {
      payment = { patientId: appt.patientId, date, amount: it.amount, note: `قسط: ${ip.title}`, planId: ip.treatmentPlanId, apptId: appt.id };
      installment = { planId: ip.id, itemId: it.id, paidOn: date };
    }
  }

  // 4) المراحل التالية المقبولة
  let nextItems: VisitPlan["nextItems"];
  if (opt.accept?.length) {
    const items: Omit<PlanItem, "id" | "done" | "sessionId">[] = [];
    for (const p of opt.accept) {
      const cost = priceForProcedure(p.step.label, state.priceList, state.usdRate);
      if (p.teeth.length) for (const t of p.teeth) items.push({ procedure: p.step.label, tooth: t, teeth: [t], cost, dueOn: p.step.dueOn, flow: p.step.flow });
      else items.push({ procedure: p.step.label, cost, dueOn: p.step.dueOn, flow: p.step.flow });
    }
    nextItems = { patientId: appt.patientId, items };
  }

  return {
    date,
    complete,
    ortho,
    session,
    payment,
    installment,
    nextItems,
    apptPatch: { status: "done", visitDone: true, ...(note ? { notes: appendNote(appt.notes, note) } : {}) },
    result: { completed: complete.length, payment: payment?.amount ?? 0, nextAdded: nextItems?.items.length ?? 0 },
  };
}
