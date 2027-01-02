/**
 * «يحتاجون موعدًا»: كل مريض/بند يستحق موعدًا خلال نافذة (7 أيام فأكثر) ولا موعد قادمًا يغطيه.
 * المصادر: بنود خطة بتاريخ مستهدف، بنود مفتوحة بلا تاريخ، تقويم مستحق، مخبر وصل، وإدخالات الانتظار اليدوية.
 */
import { addDays, fmtDateShort } from "@/lib/common/dates";
import { perfRecord } from "@/lib/common/perf";
import { scheduledItemIds, itemTeeth } from "@/lib/treatment/clinicLink";
import { effectiveDue, sessionDates } from "@/lib/treatment/healing";
import { lastOrthoVisit, needsFittingBooking, orthoNextVisit, activeTypes } from "@/lib/patients/patientType";
import type { Appointment, ClinicSession, Patient, TreatmentPlan } from "@/types";
import type { LabOrder, OrthoCase, WaitEntry } from "@/types/extras";

export type NeedKind = "plan" | "ortho" | "lab" | "manual";

export type NeedRow = {
  key: string;
  kind: NeedKind;
  patient: Patient;
  /** السبب بصيغة مقروءة */
  reason: string;
  procedure: string;
  teeth: string[];
  /** التاريخ المستهدف (قد يكون ماضيًا = متأخر) */
  due?: string;
  overdue: boolean;
  planItemIds: string[];
  waitId?: string;
  /** تقويم: عدد أسابيع الغياب منذ آخر زيارة إن تجاوزت ORTHO_ABSENT_DAYS (تُعرض شارة حمراء). غائبة في غير ذلك */
  absentWeeks?: number;
  /** أصغر = أعجل */
  rank: number;
};

export type NeedsInput = {
  patients: Patient[];
  plans: TreatmentPlan[];
  appointments: Appointment[];
  sessions: ClinicSession[];
  labOrders: LabOrder[];
  orthoCases: OrthoCase[];
  waitlist: WaitEntry[];
  today: string;
  /** نافذة الأيام (الافتراضي 7) */
  windowDays?: number;
};

/**
 * مقارن عربي واحد يُنشأ مرة. `a.localeCompare(b, "ar")` ينشئ مقارنًا جديدًا في كل نداء وهو بطيء جدًا على Hermes/أندرويد
 * (آلاف النداءات عند الترتيب = ثوانٍ مع مئات المرضى).
 */
const AR_COLLATOR: Intl.Collator | null = (() => {
  try {
    return new Intl.Collator("ar");
  } catch {
    return null;
  }
})();
const cmpName = (a: string, b: string) => (AR_COLLATOR ? AR_COLLATOR.compare(a, b) : a < b ? -1 : a > b ? 1 : 0);

const dayDiff = (a: string, b: string) => Math.round((new Date(a + "T00:00:00").getTime() - new Date(b + "T00:00:00").getTime()) / 86_400_000);

/** مريض تقويم مرّ على آخر زيارته أكثر من 8 أسابيع (56 يومًا) بلا موعد قادم يُعدّ «غائبًا» */
export const ORTHO_ABSENT_DAYS = 56;

/** نص شارة الغياب: 8–10 «أسابيع»، وما فوق «أسبوعًا» */
export const absentLabel = (weeks: number): string => `غائب ${weeks} ${weeks <= 10 ? "أسابيع" : "أسبوعًا"}`;

export function computeNeeds(i: NeedsInput): NeedRow[] {
  let tPhase = Date.now();
  const mark = (label: string) => {
    const now = Date.now();
    perfRecord(`يحتاجون: ${label}`, now - tPhase);
    tPhase = now;
  };
  const win = i.windowDays ?? 7;
  const limit = addDays(i.today, win);
  const byId = new Map(i.patients.map((p) => [p.id, p]));
  const booked = scheduledItemIds(i.appointments, i.today);
  // فهارس لكل مريض مرة واحدة: كان كل مريض يمسح كل المواعيد والجلسات والخطط (تربيعيًا مع مئات المرضى)
  const groupBy = <T extends { patientId: string }>(arr: T[]) => {
    const m = new Map<string, T[]>();
    for (const x of arr) {
      const g = m.get(x.patientId);
      if (g) g.push(x);
      else m.set(x.patientId, [x]);
    }
    return m;
  };
  const apptsBy = groupBy(i.appointments);
  const plansBy = groupBy(i.plans);
  const sessionsBy = groupBy(i.sessions);
  const labsBy = groupBy(i.labOrders);
  const orthoBy = groupBy(i.orthoCases);
  const upcomingOf = (pid: string) => (apptsBy.get(pid) ?? []).some((a) => a.status === "scheduled" && a.date >= i.today);
  const rows: NeedRow[] = [];

  // 1) بنود الخطة المفتوحة بلا موعد يغطيها (مجمّعة لكل مريض وتاريخ مستهدف)
  const groups = new Map<string, NeedRow>();
  // المرحلة 4: تواريخ جلسات الإنجاز لحساب انتهاء فترة الشفاء (تُبنى فقط إن وُجدت راحة في أي خطة)
  const hasRest = i.plans.some((pl) => pl.items.some((x) => x.rest));
  const sessDate = hasRest ? sessionDates(i.sessions) : new Map<string, string>();
  for (const pl of i.plans) {
    const p = byId.get(pl.patientId);
    if (!p || p.status !== "active") continue;
    for (let idx = 0; idx < pl.items.length; idx++) {
      const it = pl.items[idx];
      if (it.done || booked.has(it.id)) continue;
      const eff = hasRest ? effectiveDue(pl.items, idx, sessDate) : { due: it.dueOn, fromRest: false };
      const due = eff.due;
      // بند بتاريخ بعد النافذة لا يظهر بعد
      if (due && due > limit) continue;
      const gk = `${p.id}|${due ?? "none"}`;
      const teeth = itemTeeth(it);
      const g = groups.get(gk);
      if (g) {
        g.planItemIds.push(it.id);
        for (const t of teeth) if (!g.teeth.includes(t)) g.teeth.push(t);
        if (!g.procedure.includes(it.procedure)) g.procedure += `، ${it.procedure}`;
      } else {
        const overdue = !!due && due < i.today;
        groups.set(gk, {
          key: `plan:${gk}`,
          kind: "plan",
          patient: p,
          reason: (due ? (overdue ? `متأخر ${dayDiff(i.today, due)} يومًا` : due === i.today ? "اليوم" : `خلال ${dayDiff(due, i.today)} أيام`) : "بند خطة بلا موعد") + (eff.fromRest ? (due! <= i.today ? " • انتهت فترة الشفاء" : " • بعد فترة الشفاء") : ""),
          procedure: it.procedure,
          teeth: [...teeth],
          due,
          overdue,
          planItemIds: [it.id],
          rank: due ? dayDiff(due, i.today) : win + 1,
        });
      }
    }
  }
  rows.push(...groups.values());
  mark("بنود الخطة");

  // 2) تقويم: الزيارة التالية مستحقة ولا موعد قادم
  for (const p of i.patients) {
    if (p.status !== "active" || upcomingOf(p.id)) continue;
    const mySessions = sessionsBy.get(p.id) ?? [];
    const myOrtho = orthoBy.get(p.id) ?? [];
    const types = activeTypes({ patient: p, plans: plansBy.get(p.id) ?? [], sessions: mySessions, appointments: apptsBy.get(p.id) ?? [], labOrders: labsBy.get(p.id) ?? [], orthoCases: myOrtho });
    if (!types.includes("ortho")) continue;
    const last = lastOrthoVisit(myOrtho[0], mySessions, p.id);
    if (!last) continue;
    const due = orthoNextVisit(last).date;
    if (due > limit) continue;
    const overdue = due < i.today;
    const since = dayDiff(i.today, last);
    const absentWeeks = since > ORTHO_ABSENT_DAYS ? Math.floor(since / 7) : undefined;
    rows.push({
      key: `ortho:${p.id}`,
      kind: "ortho",
      patient: p,
      reason: absentWeeks
        ? `غائب عن التقويم ${absentWeeks} أسبوعًا • آخر زيارة ${fmtDateShort(last)}`
        : overdue
          ? `زيارة تقويم متأخرة ${dayDiff(i.today, due)} يومًا`
          : `زيارة تقويم خلال ${dayDiff(due, i.today)} أيام`,
      absentWeeks,
      procedure: "تقويم - مراجعة",
      teeth: [],
      due,
      overdue,
      planItemIds: [],
      rank: dayDiff(due, i.today),
    });
  }

  mark("التقويم");

  // 3) مخبر: وصل العمل ولم يُحجز تركيب
  for (const o of i.labOrders) {
    const p = byId.get(o.patientId);
    if (!p || !needsFittingBooking(o, i.appointments, i.today)) continue;
    rows.push({
      key: `lab:${o.id}`,
      kind: "lab",
      patient: p,
      reason: "وصل عمل المخبر — احجز التركيب",
      procedure: `تركيب ${o.work}`,
      teeth: o.tooth ? [o.tooth] : [],
      overdue: false,
      planItemIds: [],
      rank: -1,
    });
  }

  // 4) قائمة الانتظار اليدوية
  for (const w of i.waitlist) {
    if (w.status !== "waiting" && w.status !== "notified") continue;
    const p = byId.get(w.patientId);
    if (!p) continue;
    rows.push({
      key: `wait:${w.id}`,
      kind: "manual",
      patient: p,
      reason: w.notes?.trim() || "أُضيف يدويًا",
      procedure: w.procedure,
      teeth: [],
      due: w.date ?? w.from,
      overdue: false,
      planItemIds: [],
      waitId: w.id,
      rank: w.date ? dayDiff(w.date, i.today) : win,
    });
  }

  mark("المخبر والانتظار");
  const sorted = rows.sort((a, b) => a.rank - b.rank || cmpName(a.patient.name, b.patient.name));
  mark(`الترتيب (${rows.length} صف)`);
  return sorted;
}
