/**
 * خطة الربط، المرحلة 2: الزيارة كعمود فقري (دوال نقية، بلا React ولا مخازن، فتُختبر خارج التطبيق).
 *  - أ2 «بدء الزيارة»: يحجز معرّف الزيارة (`Appointment.sessionId`) ويسحب من الموعد الإجراء والسنّ وبنود الخطة.
 *  - أ3 ربط القديم تقريبًا: نفس المريض ونفس اليوم، ولا تخمين بين موعدين.
 *  - ب1 بطاقة «ما حدث اليوم»: كل ما سُجّل لهذه الزيارة (جلسات، دفعات، وصفة، مخبر، موافقة، صور، تعقيم، مخزون).
 *  - ج2 اقتراح الدفعة: سعر قائمة الأسعار وقسط الخطة.
 *
 * لماذا «معرّف محجوز» لا «صفّ جلسة» عند البدء؟ الجلسات في هذا التطبيق تعني «عملًا أُنجز» وتقرؤها أقسام كثيرة
 * (خطوات العصب، التيجان، آخر إجراء، المتابعات الدورية، التقارير). صفّ جلسة فارغ عند البدء كان سيُحسب عملًا منجزًا
 * في كل هذه الأقسام، وسيبقى «شبحًا» إن غادر المريض دون إنهاء. لذلك يُحجز المعرّف على الموعد، ويصير معرّف أول جلسة
 * تُنشأ عند الإنهاء، وما يُسجَّل في الأثناء يحمل المعرّف نفسه.
 */
import type { Appointment, ClinicSession, Payment, PlanItem, Prescription, ProcedureDef, StockMove, TreatmentPlan } from "@/types";
import type { ConsentRecord, DentalExam, InstallPlan, LabOrder, PriceItem, SterilCycle } from "@/types/extras";
import type { ConsentTemplate } from "@/lib/treatment/consents";
import { requiredConsent } from "@/lib/treatment/procedures";
import type { PatientPhoto, PhotoKind } from "@/lib/patients/photoModel";
import { startPatch } from "@/lib/schedule/chairTime";
import { itemTeeth, priceForProcedure } from "@/lib/treatment/clinicLink";
import { uid } from "@/lib/common/id";
import { autoVisitItems } from "@/lib/visit/visitPlan";

// ───────────────────────────── أ2: بدء الزيارة

/**
 * تعديل الموعد عند «بدء الزيارة»: وصل + بدء المؤقت (كما كان «بدأ العلاج») + حجز معرّف الزيارة إن لم يُحجز.
 * يُرجع null إن لم يصلح الموعد للبدء (منتهٍ أو غير مجدول/واصل). إعادة الضغط لا تغيّر المعرّف المحجوز.
 */
export function startVisitPatch(
  a: Pick<Appointment, "status" | "startedAt" | "visitDone" | "sessionId">,
  now: number,
  genId: () => string = uid,
): Partial<Appointment> | null {
  const p = startPatch(a, now);
  if (!p) return null;
  return { ...p, sessionId: a.sessionId ?? genId() };
}

export type VisitPull = { procedure: string; teeth: string[]; itemIds: string[] };

/**
 * ما «يسحبه» بدء الزيارة من الموعد: الإجراء، والأسنان (من الموعد أو من بنود الخطة)، وبنود الخطة المرتبطة.
 * الموعد غير المربوط ببند يلتقط البنود المفتوحة المطابقة بالإجراء والسنّ (نفس قاعدة ج1: لا تخمين بين بنود).
 * قراءة فقط: لا يكتب شيئًا في الموعد (فلا يتحوّل التخمين الخاطئ إلى ربط دائم).
 */
export function visitPull(
  appt: Pick<Appointment, "patientId" | "procedure" | "teeth" | "planItemIds">,
  plans: TreatmentPlan[],
): VisitPull {
  const all = plans.filter((p) => p.patientId === appt.patientId).flatMap((p) => p.items);
  const ids = appt.planItemIds?.length ? appt.planItemIds.filter((id) => all.some((i) => i.id === id)) : autoVisitItems(appt, plans);
  const items = ids.map((id) => all.find((i) => i.id === id)).filter((x): x is PlanItem => !!x);
  const teeth = appt.teeth?.length ? [...appt.teeth] : [...new Set(items.flatMap(itemTeeth))];
  return { procedure: appt.procedure, teeth, itemIds: ids };
}

// ───────────────────────────── ب2: الزيارة المفتوحة (لختم ما يُسجَّل أثناءها)

/**
 * الزيارة الجارية للمريض: موعد وصل وبدأ مؤقته ولم تنتهِ وله معرّف زيارة محجوز (أ2).
 * أكثر من زيارة جارية لنفس المريض ← لا ختم (لا تخمين). تُستعمل لختم الوصفة والمخبر والموافقة والفحص والصور.
 */
export function openVisitOf(patientId: string, appts: Pick<Appointment, "id" | "patientId" | "date" | "status" | "startedAt" | "visitDone" | "sessionId">[]): { apptId: string; visitId: string; date: string } | undefined {
  const open = appts.filter((a) => a.patientId === patientId && a.status === "arrived" && !!a.startedAt && !a.visitDone && !!a.sessionId);
  return open.length === 1 ? { apptId: open[0].id, visitId: open[0].sessionId as string, date: open[0].date } : undefined;
}

// ───────────────────────────── د2: اقتراح الموافقة عند بدء الزيارة

export type ConsentAsk = { template: ConsentTemplate; state: "none" | "pending"; record?: ConsentRecord };

/**
 * الموافقة التي يُسأل عنها عند «بدء الزيارة»: ما يطلبه كتالوج الإجراءات لهذا الموعد (د1) ولم يوقّعه المريض.
 * موقَّعة (في أي تاريخ) ← لا سؤال. محفوظة غير موقَّعة ← `pending` (تُفتح للتوقيع). لا شيء ← `none` (تُنشأ من القالب).
 * إجراء بلا موافقة في الكتالوج ← undefined. الموعد لا يُعدَّل أبدًا؛ هذا سؤال فقط.
 */
export function consentToAsk(procedure: string | undefined, patientId: string, consents: ConsentRecord[], list: ProcedureDef[]): ConsentAsk | undefined {
  const template = requiredConsent(procedure, list);
  if (!template) return undefined;
  const mine = consents.filter((c) => c.patientId === patientId && c.templateId === template.id).sort((a, b) => b.createdAt - a.createdAt);
  if (mine.some((c) => c.signed)) return undefined;
  return mine[0] ? { template, state: "pending", record: mine[0] } : { template, state: "none" };
}

// ───────────────────────────── أ3: ربط القديم تقريبًا

/** موعد «حيّ»: يُحتمل أن تكون الزيارة حدثت فيه (لا الملغى ولا المؤجَّل ولا من لم يحضر) */
export const isLiveAppt = (a: Pick<Appointment, "status">): boolean => a.status !== "cancelled" && a.status !== "postponed" && a.status !== "no_show";

type DayRec = { patientId: string; date: string; procedure?: string; tooth?: string };

/**
 * أ3: الموعد الأقرب لسجل قديم بلا ربط: نفس المريض ونفس اليوم.
 * موعد حيّ وحيد ← هو. أكثر من موعد ← يُضيَّق بالإجراء ثم بالسنّ، وإن بقي أكثر من احتمال أو لا شيء ← لا ربط (لا تخمين).
 */
export function approxAppt(rec: DayRec, appts: Appointment[]): Appointment | undefined {
  const day = appts.filter((a) => a.patientId === rec.patientId && a.date === rec.date && isLiveAppt(a));
  if (day.length <= 1) return day[0];
  const proc = rec.procedure?.trim();
  if (!proc) return undefined;
  let c = day.filter((a) => a.procedure === proc || a.procedure.includes(proc) || proc.includes(a.procedure));
  if (c.length > 1 && rec.tooth) {
    const ts = itemTeeth({ tooth: rec.tooth });
    c = c.filter((a) => a.teeth?.some((t) => ts.includes(t)));
  }
  return c.length === 1 ? c[0] : undefined;
}

/** موعد الجلسة: الربط الدقيق أولًا (`appointmentId` أو معرّف الزيارة المحجوز)، ثم التقريبي لجلسة قديمة */
export function apptOfSession(
  s: Pick<ClinicSession, "id" | "patientId" | "date" | "procedure" | "tooth" | "appointmentId">,
  appts: Appointment[],
): { appt: Appointment; approx: boolean } | undefined {
  if (s.appointmentId) {
    const a = appts.find((x) => x.id === s.appointmentId);
    if (a) return { appt: a, approx: false };
  }
  const byVisit = appts.find((x) => x.sessionId === s.id);
  if (byVisit) return { appt: byVisit, approx: false };
  const near = approxAppt(s, appts);
  return near ? { appt: near, approx: true } : undefined;
}

/** مفتاح الزيارة: `a:<موعد>` أو (بلا موعد) `d:<مريض>|<يوم>`، فجلسات الزيارة الواحدة تتجمّع تحت مفتاح واحد */
export function visitKeyOf(s: Pick<ClinicSession, "id" | "patientId" | "date" | "procedure" | "tooth" | "appointmentId">, appts: Appointment[]): string {
  const hit = apptOfSession(s, appts);
  return hit ? `a:${hit.appt.id}` : `d:${s.patientId}|${s.date}`;
}

/** لكل جلسة: مفتاح زيارتها، وهل هي أول جلسات زيارتها في القائمة (لتُعرض البطاقة مرة واحدة لكل زيارة) */
export function visitGroups(sessions: ClinicSession[], appts: Appointment[]): Map<string, { key: string; first: boolean }> {
  const seen = new Set<string>();
  const out = new Map<string, { key: string; first: boolean }>();
  for (const s of sessions) {
    const key = visitKeyOf(s, appts);
    out.set(s.id, { key, first: !seen.has(key) });
    seen.add(key);
  }
  return out;
}

/** ز1: مرجع زيارة من معرّفاتها (موعد أو معرّف زيارة محجوز أو جلسة)، أو undefined إن لم تُوجد */
export function visitRefById(patientId: string, ids: { apptId?: string; visitId?: string }, sessions: ClinicSession[], appts: Appointment[]): VisitRef | undefined {
  const a = appts.find((x) => x.patientId === patientId && ((ids.apptId && x.id === ids.apptId) || (ids.visitId && x.sessionId === ids.visitId)));
  if (a) return visitRefOfAppt(a, sessions, appts);
  const s = ids.visitId ? sessions.find((x) => x.patientId === patientId && x.id === ids.visitId) : undefined;
  return s ? visitRefOf(s, sessions, appts) : undefined;
}

// ───────────────────────────── ب1: بطاقة «ما حدث اليوم»

export type VisitRef = {
  key: string;
  patientId: string;
  date: string;
  apptId?: string;
  /** معرّف الزيارة المحجوز على الموعد (قد لا توجد جلسة بهذا المعرّف بعد) */
  visitId?: string;
  sessionIds: string[];
  /** سجلات بلا ربط تُنسب لليوم تقريبًا فقط إن كانت هذه الزيارة الوحيدة في يومها */
  approxOk: boolean;
};

/** مرجع الزيارة لجلسة معيّنة (من جلسات المريض ومواعيده) */
export function visitRefOf(s: ClinicSession, sessions: ClinicSession[], appts: Appointment[]): VisitRef {
  const key = visitKeyOf(s, appts);
  const mine = sessions.filter((x) => x.patientId === s.patientId);
  const members = mine.filter((x) => visitKeyOf(x, appts) === key);
  const apptId = key.startsWith("a:") ? key.slice(2) : undefined;
  const appt = apptId ? appts.find((a) => a.id === apptId) : undefined;
  const date = appt?.date ?? s.date;
  const keys = new Set<string>();
  for (const x of mine) if (x.date === date) keys.add(visitKeyOf(x, appts));
  for (const a of appts) if (a.patientId === s.patientId && a.date === date && isLiveAppt(a)) keys.add(`a:${a.id}`);
  return { key, patientId: s.patientId, date, apptId, visitId: appt?.sessionId, sessionIds: members.map((x) => x.id), approxOk: keys.size <= 1 };
}

/** مرجع زيارة من موعد مباشرة (زيارة جارية لم تُنشأ جلساتها بعد، أو موعد منتهٍ بلا جلسات) */
export function visitRefOfAppt(a: Appointment, sessions: ClinicSession[], appts: Appointment[]): VisitRef {
  const members = sessions.filter((x) => x.patientId === a.patientId && visitKeyOf(x, appts) === `a:${a.id}`);
  const others = appts.filter((x) => x.id !== a.id && x.patientId === a.patientId && x.date === a.date && isLiveAppt(x));
  return { key: `a:${a.id}`, patientId: a.patientId, date: a.date, apptId: a.id, visitId: a.sessionId, sessionIds: members.map((x) => x.id), approxOk: others.length === 0 };
}

export type VisitData = {
  appointments: Appointment[];
  sessions: ClinicSession[];
  plans: TreatmentPlan[];
  payments: Payment[];
  prescriptions: Prescription[];
  stockMoves: StockMove[];
  labOrders: LabOrder[];
  consents: ConsentRecord[];
  exams: DentalExam[];
  cycles: SterilCycle[];
  photos: PatientPhoto[];
};

/** ما يراه المستخدم حسب صلاحياته: القسم المحجوب لا يُجمع أصلًا (لا يُسرَّب عدده ولا نصه) */
export type VisitSees = { money?: boolean; rx?: boolean; lab?: boolean; consents?: boolean; exams?: boolean; photos?: boolean; steril?: boolean; stock?: boolean };

type Tagged<T> = T & { approx: boolean };

export type VisitDay = {
  ref: VisitRef;
  appt?: Appointment;
  /** المريض على الكرسي الآن (زيارة جارية) */
  open: boolean;
  pull?: VisitPull;
  /** بنود الخطة المربوطة بالزيارة ولم تُنجَز بعد */
  planned: { id: string; label: string }[];
  sessions: { id: string; procedure: string; tooth?: string; cost: number; notes?: string }[];
  charged: number;
  payments: Tagged<{ id: string; amount: number; note?: string; refund?: boolean }>[];
  paid: number;
  prescriptions: Tagged<{ id: string; drugs: string[] }>[];
  labs: Tagged<{ id: string; work: string; tooth?: string; event?: string }>[];
  consents: Tagged<{ id: string; title: string; signed: boolean }>[];
  exams: Tagged<{ id: string; diagnoses: number }>[];
  photos: Tagged<{ id: string; kind: PhotoKind; tooth?: string }>[];
  cycles: { id: string; device: string; passed: boolean }[];
  stock: { id: string; itemId: string; kind: StockMove["kind"]; quantity: number; note?: string }[];
  /** عدد السجلات المنسوبة تقريبًا (لتنبيه «تقريبي») */
  approxCount: number;
};

const planLabel = (i: PlanItem): string => {
  const t = itemTeeth(i);
  return `${i.procedure}${t.length ? ` • سن ${t.join("،")}` : ""}`;
};

/** يجمع كل ما حدث في زيارة واحدة: الربط الدقيق أولًا، ثم التقريبي (نفس المريض واليوم) للسجلات التي لا ربط لها */
export function visitDay(ref: VisitRef, d: VisitData, sees: VisitSees): VisitDay {
  const ids = new Set<string>([...ref.sessionIds, ...(ref.visitId ? [ref.visitId] : [])]);
  const mode = (r: { patientId: string; date: string; sessionId?: string; apptId?: string }): "exact" | "approx" | null => {
    if ((r.sessionId && ids.has(r.sessionId)) || (r.apptId && ref.apptId && r.apptId === ref.apptId)) return "exact";
    if (r.sessionId || r.apptId) return null;
    return ref.approxOk && r.patientId === ref.patientId && r.date === ref.date ? "approx" : null;
  };

  const appt = ref.apptId ? d.appointments.find((a) => a.id === ref.apptId) : undefined;
  const sessions = d.sessions
    .filter((s) => ref.sessionIds.includes(s.id))
    .map((s) => ({ id: s.id, procedure: s.procedure, tooth: s.tooth, cost: s.cost, notes: s.notes }));
  const pull = appt ? visitPull(appt, d.plans) : undefined;
  const planned = (pull?.itemIds ?? [])
    .map((id) => d.plans.flatMap((p) => p.items).find((i) => i.id === id))
    .filter((i): i is PlanItem => !!i && !i.done)
    .map((i) => ({ id: i.id, label: planLabel(i) }));

  const payments: VisitDay["payments"] = [];
  if (sees.money)
    for (const p of d.payments) {
      const m = mode(p);
      if (m) payments.push({ id: p.id, amount: p.amount, note: p.note, refund: p.refund, approx: m === "approx" });
    }

  const prescriptions: VisitDay["prescriptions"] = [];
  if (sees.rx)
    for (const r of d.prescriptions) {
      const m = mode(r);
      if (m) prescriptions.push({ id: r.id, drugs: r.lines.map((l) => l.drug).filter(Boolean), approx: m === "approx" });
    }

  const labs: VisitDay["labs"] = [];
  if (sees.lab)
    for (const o of d.labOrders) {
      const exact = o.sessionId && ids.has(o.sessionId);
      if (exact) labs.push({ id: o.id, work: o.work, tooth: o.tooth, approx: false });
      else if (!o.sessionId && ref.approxOk && o.patientId === ref.patientId && (o.sentOn === ref.date || o.fittedOn === ref.date))
        labs.push({ id: o.id, work: o.work, tooth: o.tooth, event: o.fittedOn === ref.date ? "رُكّب" : "أُرسل", approx: true });
    }

  const consents: VisitDay["consents"] = [];
  if (sees.consents)
    for (const c of d.consents) {
      const m = mode(c);
      if (m) consents.push({ id: c.id, title: c.title, signed: c.signed, approx: m === "approx" });
    }

  const exams: VisitDay["exams"] = [];
  if (sees.exams)
    for (const e of d.exams) {
      const m = mode(e);
      if (m) exams.push({ id: e.id, diagnoses: e.diagnoses.length, approx: m === "approx" });
    }

  const photos: VisitDay["photos"] = [];
  if (sees.photos)
    for (const p of d.photos) {
      const m = mode({ patientId: p.patientId, date: p.takenAt, sessionId: p.sessionId, apptId: p.apptId });
      if (m) photos.push({ id: p.id, kind: p.kind, tooth: p.tooth, approx: m === "approx" });
    }

  // التعقيم والمخزون لا مريض لهما: ربط دقيق فقط (لا تقدير بنفس اليوم)
  const cycles = sees.steril ? d.cycles.filter((c) => c.sessionId && ids.has(c.sessionId)).map((c) => ({ id: c.id, device: c.device, passed: c.passed })) : [];
  const stock = sees.stock
    ? d.stockMoves.filter((m) => m.sessionId && ids.has(m.sessionId)).map((m) => ({ id: m.id, itemId: m.itemId, kind: m.kind, quantity: m.quantity, note: m.note }))
    : [];

  const approxCount = [payments, prescriptions, labs, consents, exams, photos].reduce((n, l) => n + l.filter((x) => x.approx).length, 0);
  return {
    ref,
    appt,
    open: !!appt && appt.status === "arrived" && !!appt.startedAt && !appt.visitDone,
    pull,
    planned,
    sessions,
    charged: sessions.reduce((a, s) => a + s.cost, 0),
    payments,
    paid: payments.reduce((a, p) => a + p.amount, 0),
    prescriptions,
    labs,
    consents,
    exams,
    photos,
    cycles,
    stock,
    approxCount,
  };
}

/** عدد الصور لكل نوع، لنص مختصر («قبل 2 • بعد 2») */
export function photoCounts(photos: { kind: PhotoKind }[]): Partial<Record<PhotoKind, number>> {
  const out: Partial<Record<PhotoKind, number>> = {};
  for (const p of photos) out[p.kind] = (out[p.kind] ?? 0) + 1;
  return out;
}

/** هل في اليوم ما يستحق العرض غير الجلسات نفسها؟ (لإخفاء زر البطاقة الفارغة) */
export const dayHasMore = (v: VisitDay): boolean =>
  !!(v.appt || v.planned.length || v.payments.length || v.prescriptions.length || v.labs.length || v.consents.length || v.exams.length || v.photos.length || v.cycles.length || v.stock.length);

// ───────────────────────────── ج2: اقتراح الدفعة

/**
 * سعر الإجراء من قائمة الأسعار لزيارة بلا بنود خطة محدّدة التكلفة: السعر × عدد الأسنان (بند لكل سنّ كما في الخطة).
 * بلا سعر في القائمة ← لا اقتراح.
 */
export function listPriceSuggestion(i: { procedure: string; teeth?: string[]; priceList: PriceItem[]; usdRate: number }): { unit: number; count: number; total: number } | undefined {
  const unit = priceForProcedure(i.procedure, i.priceList, i.usdRate);
  if (!(unit > 0)) return undefined;
  const count = Math.max(1, i.teeth?.length ?? 0);
  return { unit, count, total: unit * count };
}

export type DueInstallmentFor = { plan: InstallPlan; item: InstallPlan["items"][number]; late: boolean };

const nextUnpaid = (p: InstallPlan) => [...p.items].filter((i) => !i.paidOn && i.amount > 0).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))[0];

/**
 * ج2: قسط الخطة المستحق في هذه الزيارة لزيارة غير التقويم: خطة التقسيط المربوطة بخطة العلاج التي ستُسجَّل عليها الدفعة.
 * أكثر من خطة تقسيط لنفس خطة العلاج ← لا اقتراح (لا تخمين). (زيارة التقويم لها مسارها الأقدم `dueOrthoInstallment`.)
 */
export function dueInstallmentForPlan(plans: InstallPlan[], patientId: string, targetPlanId: string | undefined, today: string): DueInstallmentFor | undefined {
  if (!targetPlanId) return undefined;
  const open = plans.filter((p) => p.patientId === patientId && p.treatmentPlanId === targetPlanId && !!nextUnpaid(p));
  if (open.length !== 1) return undefined;
  const item = nextUnpaid(open[0]);
  return item ? { plan: open[0], item, late: item.due < today } : undefined;
}
