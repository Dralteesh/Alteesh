/**
 * تخطيط إنهاء الزيارة كدالة نقية: تأخذ لقطة من الحالة وتُرجع «ما يجب فعله» دون لمس أي مخزن.
 * visitFlow.completeVisit تنفّذ الخطة على المخازن. الفصل يسمح باختبار المنطق خارج التطبيق (scripts/tests/visit/test-visit.ts).
 */
import { isPlanProcedure, itemTeeth, openItems, priceForProcedure, scheduledItemIds } from "@/lib/treatment/clinicLink";
import { addDays, toISO } from "@/lib/common/dates";
import { isImplantPlan } from "@/lib/dental/implantPlan";
import { liveDetailLine } from "@/lib/visit/liveDetail";
import { uid } from "@/lib/common/id";
import type { NextStep } from "@/lib/treatment/workflows";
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

/**
 * ج1: بنود الخطة المفتوحة التي تطابق موعدًا لم يُربط ببند (نفس الإجراء والسنّ) لتُعلَّم منجزة عند إنهاء الزيارة.
 * موعد مربوط أصلًا (`planItemIds`) ← لا شيء (يُعالَج كما كان). بأسنان: كل سنّ يلتقط أول بند مطابق.
 * بلا أسنان: بند وحيد بنفس الإجراء فقط (لا تخمين بين بنود متعددة).
 */
export function autoVisitItems(appt: Pick<Appointment, "patientId" | "procedure" | "teeth" | "planItemIds">, plans: TreatmentPlan[]): string[] {
  if (appt.planItemIds?.length || !isPlanProcedure(appt.procedure)) return [];
  const pool = openItems(plans, appt.patientId).filter((o) => o.item.procedure === appt.procedure);
  if (!pool.length) return [];
  if (!appt.teeth?.length) return pool.length === 1 ? [pool[0].item.id] : [];
  const picked: string[] = [];
  for (const t of appt.teeth) {
    const hit = pool.find((o) => !picked.includes(o.item.id) && itemTeeth(o.item).includes(t));
    if (hit) picked.push(hit.item.id);
  }
  return picked;
}

/** قرار المالك (2026-12-21): بند علاج التقويم يبقى مفتوحًا حتى يعلّمه الطبيب بنفسه، فلا تأتي علامة «منجز» جاهزة */
export const staysOpen = (procedure: string): boolean => /تقويم|براكيت|ortho/i.test(procedure);

/** بعد كم يومًا من الزيارة يُقترح موعد المتابعة حين لا تاريخ مستهدف للبند */
export const FOLLOWUP_DEFAULT_DAYS = 7;

export type PlanFollowUp = { itemId: string; planId: string; procedure: string; teeth: string[]; due: string; /** هل التاريخ من «التاريخ المستهدف» للبند (وإلا الافتراضي) */ targeted: boolean };

/**
 * ج3: اقتراح موعد المتابعة من الخطة: أقرب بند مفتوح لم يُنجَز الآن ولا يغطّيه موعد قادم.
 * الأقرب = أصغر تاريخ مستهدف، ثم ترتيب البند في الخطة. التاريخ = المستهدف إن كان بعد الزيارة، وإلا بعد أسبوع من الزيارة.
 * خطط الزرع المالية المرحلية تُستثنى (مراحلها تُحجز من قسم الزرع).
 */
export function nextPlanFollowUp(
  i: { plans: TreatmentPlan[]; appointments: Appointment[]; patientId: string; doneItemIds: string[]; visitDate: string; today: string },
): PlanFollowUp | undefined {
  const skip = new Set(i.doneItemIds);
  const booked = scheduledItemIds(i.appointments, i.today);
  const cands = openItems(i.plans, i.patientId)
    .filter((o) => !skip.has(o.item.id) && !booked.has(o.item.id) && !isImplantPlan(o.plan))
    .map((o, idx) => ({ o, idx }))
    .sort((a, b) => (a.o.item.dueOn ?? "9999").localeCompare(b.o.item.dueOn ?? "9999") || a.idx - b.idx);
  const hit = cands[0]?.o;
  if (!hit) return undefined;
  const earliest = addDays(i.visitDate, 1);
  const targeted = !!hit.item.dueOn && hit.item.dueOn >= earliest;
  const due = targeted ? hit.item.dueOn! : addDays(i.visitDate, FOLLOWUP_DEFAULT_DAYS);
  return { itemId: hit.item.id, planId: hit.plan.id, procedure: hit.item.procedure, teeth: itemTeeth(hit.item), due, targeted };
}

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
  /** الدفعة 7: طلبات مخبر تُنشأ عند الإنهاء (من لون/مادة التاج المكتوبين في الجلسة)؛ تنفّذها completeVisit لا planVisit */
  labs?: import("@/lib/visit/liveFinish").CrownLabDraft[];
  date?: string;
  /** كلفة الزيارة مباشرة (عيادة لا تستعمل خطة ببنود): تُسجَّل جلسةً إن لم يُنجَز بند */
  charge?: { amount: number; foreign?: ForeignAmount };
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
  session?: { patientId: string; date: string; procedure: string; tooth?: string; notes: string; cost: number; foreign?: ForeignAmount };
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
  // الدفعة 7: ما كُتب في بطاقات الجلسة يُلحق بملاحظة أول جلسة منجزة (مرة واحدة) ولا يُغيّر ملاحظة الموعد نفسها
  const live = liveDetailLine(appt);
  const firstNote = live ? appendNote(note, live) : note;

  // 1) بنود الخطة: كل معرّف مرة واحدة، ولا يُنجَز ما أُنجز سابقًا
  const complete: VisitPlan["complete"] = [];
  const seen = new Set<string>();
  for (const id of opt.itemIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const plan = state.plans.find((p) => p.items.some((i) => i.id === id));
    const item = plan?.items.find((i) => i.id === id);
    if (plan && item && !item.done) complete.push({ planId: plan.id, itemId: id, ...(firstNote && !complete.length ? { note: firstNote } : {}) });
  }

  // 2) إعدادات النوع
  const ex = appt.extra;
  let ortho: VisitPlan["ortho"];
  // D5: السلك أو المطاطات وحدها زيارة تقويم أيضًا، لا «العمل» فقط
  const orthoDone = [ex?.ortho?.work, ex?.ortho?.wire && `سلك ${ex.ortho.wire}`, ex?.ortho?.elastics && `مطاطات ${ex.ortho.elastics}`].filter(Boolean).join(" • ");
  if (ex?.ortho && orthoDone) {
    const cur = state.orthoCases.find((o) => o.patientId === appt.patientId);
    const next = ex.ortho.nextWeeks ? `بعد ${ex.ortho.nextWeeks} أسابيع` : undefined;
    ortho = { patientId: appt.patientId, visits: [...(cur?.visits ?? []), { id: genId(), date, done: orthoDone, next, ...(note ? { note } : {}) }] };
  }
  let session: VisitPlan["session"];
  const hasExtra = !!(ex?.implant?.stage || ex?.endo?.stage || ex?.crowns?.stage || ex?.pedo?.work || orthoDone);
  // D6/D7: ما كُتب في البطاقات دون اختيار المرحلة يُسجَّل أيضًا
  const charge = opt.charge && opt.charge.amount > 0 ? opt.charge : undefined;
  if (complete.length === 0 && (charge || ((hasExtra || live) && isPlanProcedure(appt.procedure)))) {
    const detail = [ex?.implant?.stage, ex?.implant?.system, ex?.implant?.size, ex?.endo?.stage, ex?.crowns?.stage, ex?.pedo?.work].filter(Boolean).join(" • ");
    session = {
      patientId: appt.patientId,
      date,
      procedure: appt.procedure,
      tooth: appt.teeth?.length ? appt.teeth.join("،") : undefined,
      notes: appendNoteIf(appendNoteIf(detail ? `من الموعد: ${detail}` : "من الموعد", live), note),
      cost: charge?.amount ?? 0,
      ...(charge?.foreign ? { foreign: charge.foreign } : {}),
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
