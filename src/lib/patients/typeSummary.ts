/**
 * ملخص المريض بصفحة واحدة لكل نمط (تقويم/تيجان/زرع/أطفال/عصب): دوال نقية بلا React ولا مخازن.
 * يجمع: الحقائق الأساسية للنمط، بنود الخطة المتعلقة به وتقدّمها، آخر الزيارات والقادمة، والمتبقي ماليًا.
 * يُحوَّل إلى PDF بـ`typeSummaryHtml` (pdfHtml.ts) ويُشارك أو يُطبع.
 */
import { fmtDateShort } from "@/lib/common/dates";
import { itemTeeth } from "@/lib/treatment/clinicLink";
import {
  PATIENT_TYPES,
  endoProgress,
  lastImplantSurgery,
  lastOrthoVisit,
  orthoNextVisit,
  overdueLabOrders,
  pedoReminderDate,
  procedureTypes,
  type PatientTypeKey,
} from "@/lib/patients/patientType";
import type { PlanFin } from "@/lib/money/planFinance";
import { remembered } from "@/lib/patients/typeVisit";
import type { Appointment, ClinicSession, Patient } from "@/types";
import type { LabOrder, OrthoCase } from "@/types/extras";

export type SummaryItem = { procedure: string; teeth: string[]; done: boolean };
export type SummaryVisit = { date: string; procedure: string };
export type TypeSummary = {
  type: PatientTypeKey;
  label: string;
  /** حقائق مختصرة: [التسمية، القيمة] */
  facts: [string, string][];
  items: SummaryItem[];
  progress: { done: number; total: number };
  /** مالية الخطط التي فيها بنود من هذا النمط؛ null إن لم توجد */
  money: { net: number; paid: number; remaining: number } | null;
  /** آخر الزيارات (الأحدث أولًا، حتى 5) */
  visits: SummaryVisit[];
  /** المواعيد القادمة (الأقرب أولًا، حتى 3) */
  upcoming: SummaryVisit[];
};

const PEDO_RX = /فلورايد|فلوريد|سد|سدّ|لبني|لبنية|sealant|fluoride/i;
const LAB_LABEL: Record<string, string> = { sent: "عند المخبر", received: "وصل", fitted: "رُكّب" };

/** هل الإجراء من هذا النمط؟ (الأطفال: فلورايد/سدّ/لبني، فهم لا يُستنتجون من الاسم وحده) */
export function isTypeProcedure(type: PatientTypeKey, procedure: string): boolean {
  return type === "pedo" ? PEDO_RX.test(procedure) : procedureTypes(procedure).includes(type);
}

export type SummaryInput = {
  type: PatientTypeKey;
  patient: Patient;
  appointments: Appointment[];
  sessions: ClinicSession[];
  /** مالية خطط المريض (patientPlanFinance(...).plans) */
  plans: PlanFin[];
  labOrders: LabOrder[];
  orthoCase?: OrthoCase;
  today: string;
  nowYear?: number;
};

export function buildTypeSummary(i: SummaryInput): TypeSummary {
  const { type, patient: p, today } = i;
  const pid = p.id;
  const mineAppts = i.appointments.filter((a) => a.patientId === pid);
  const mineSessions = i.sessions.filter((s) => s.patientId === pid);
  const mineLabs = i.labOrders.filter((l) => l.patientId === pid);
  const isMine = (a: Appointment) => isTypeProcedure(type, a.procedure) || !!a.extra?.[type];

  // بنود الخطة المتعلقة بالنمط، والخطط التي تحويها (للمالية)
  const fin = i.plans.filter((x) => x.plan.patientId === pid && x.plan.items.some((it) => isTypeProcedure(type, it.procedure)));
  const items: SummaryItem[] = fin.flatMap((x) =>
    x.plan.items.filter((it) => isTypeProcedure(type, it.procedure)).map((it) => ({ procedure: it.procedure, teeth: itemTeeth(it), done: !!it.done })),
  );
  const money = fin.length ? { net: fin.reduce((a, x) => a + x.net, 0), paid: fin.reduce((a, x) => a + x.paid, 0), remaining: fin.reduce((a, x) => a + x.remaining, 0) } : null;

  // الزيارات: جلسات النمط + مواعيد منجزة/حاضرة للنمط (بلا تكرار لليوم والإجراء نفسه)
  const seen = new Set<string>();
  const visits: SummaryVisit[] = [];
  const pushVisit = (date: string, procedure: string) => {
    const k = `${date}|${procedure}`;
    if (seen.has(k)) return;
    seen.add(k);
    visits.push({ date, procedure });
  };
  for (const s of mineSessions) if (isTypeProcedure(type, s.procedure)) pushVisit(s.date, s.procedure);
  for (const a of mineAppts) if ((a.status === "done" || a.status === "arrived" || a.visitDone) && isMine(a)) pushVisit(a.date, a.procedure);
  visits.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const upcomingAppts = mineAppts
    .filter((a) => a.status === "scheduled" && a.date >= today && isMine(a))
    .sort((a, b) => (a.date + a.startTime < b.date + b.startTime ? -1 : 1));
  const upcoming = upcomingAppts.slice(0, 3).map((a) => ({ date: a.date, procedure: a.procedure }));

  const facts: [string, string][] = [];
  const add = (k: string, v: string | undefined | false) => {
    if (v) facts.push([k, v]);
  };
  const mem = remembered(i.appointments, type, pid);
  const lastVisit = visits[0];

  if (type === "ortho") {
    const first = [...visits].reverse()[0];
    const last = lastOrthoVisit(i.orthoCase, mineSessions, pid) ?? lastVisit?.date;
    add("التصنيف", i.orthoCase?.angleClass);
    add("الجهاز", i.orthoCase?.appliance);
    add("بداية العلاج", first ? fmtDateShort(first.date) : undefined);
    add("عدد الزيارات", visits.length ? String(visits.length) : undefined);
    add("آخر زيارة", last ? fmtDateShort(last) : undefined);
    add("السلك الحالي", mem.wire);
    add("المطاطات", mem.elastics);
    if (!upcoming.length && last) add("الزيارة القادمة المقترحة", fmtDateShort(orthoNextVisit(last).date));
  } else if (type === "implant") {
    const surgery = lastImplantSurgery(mineSessions, pid);
    add("تاريخ الجراحة", surgery ? fmtDateShort(surgery) : undefined);
    add("آخر مرحلة", lastVisit?.procedure);
    add("نظام الزرعة", mem.system);
    add("القياس", mem.size);
    add("متابعات قادمة", upcoming.length ? String(upcomingAppts.length) : undefined);
  } else if (type === "endo") {
    const e = endoProgress(i.sessions, pid);
    add("جلسات العصب", e.count ? String(e.count) : undefined);
    add("الحشو النهائي", e.count || e.finalDone ? (e.finalDone ? "تم" : "لم يتم بعد") : undefined);
    add("آخر مرحلة", lastVisit?.procedure);
    add("القنوات", mem.canals);
  } else if (type === "crowns") {
    const late = overdueLabOrders(mineLabs, pid, today).length;
    for (const l of mineLabs) add(`${l.work}${l.tooth ? ` • سن ${l.tooth}` : ""}`, LAB_LABEL[l.status] ?? l.status);
    add("طلبات متأخرة", late ? String(late) : undefined);
  } else {
    const age = p.birthYear ? (i.nowYear ?? new Date().getFullYear()) - p.birthYear : undefined;
    const lastFl = [...mineSessions].filter((s) => PEDO_RX.test(s.procedure)).map((s) => s.date).sort().pop();
    add("العمر", age != null ? `${age} سنة` : undefined);
    add("آخر فلورايد/سدّ", lastFl ? fmtDateShort(lastFl) : undefined);
    add("الموعد الوقائي القادم", fmtDateShort(upcomingAppts[0]?.date ?? pedoReminderDate(mineSessions, pid, today)));
  }

  return {
    type,
    label: PATIENT_TYPES[type].label,
    facts,
    items,
    progress: { done: items.filter((x) => x.done).length, total: items.length },
    money,
    visits: visits.slice(0, 5),
    upcoming,
  };
}
