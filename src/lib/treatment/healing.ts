/**
 * المرحلة 4 — فترات الشفاء (دوال نقية، بلا React ولا مخازن).
 * `PlanItem.rest` = راحة بعد إنجاز البند قبل **البند التالي مباشرة** في الخطة (زرع ← 3 أشهر ← طبعة).
 *  - لا نخزّن تاريخًا: يُحسب من تاريخ جلسة الإنجاز (`sessionId`)، فتعديل الراحة أو التراجع عن الإنجاز يعيد الحساب وحده.
 *  - الاستحقاق الفعلي للبند = الأبعد من `dueOn` (مسارات workflows) وانتهاء الراحة.
 *  - بند سابق لم يُنجَز (أو بلا جلسة) لا يحجب شيئًا: لا نعرف متى يبدأ الشفاء.
 */
import { addDays, pad } from "@/lib/common/dates";
import { itemTeeth } from "@/lib/treatment/clinicLink";
import type { Appointment, ClinicSession, PlanItem, PlanRest, RestUnit, TreatmentPlan } from "@/types";

export const REST_UNITS: { id: RestUnit; label: string }[] = [
  { id: "d", label: "أيام" },
  { id: "w", label: "أسابيع" },
  { id: "m", label: "أشهر" },
];
export const REST_MAX = 999;

const FORMS: Record<RestUnit, [string, string, string, string]> = {
  d: ["يوم", "يومان", "أيام", "يومًا"],
  w: ["أسبوع", "أسبوعان", "أسابيع", "أسبوعًا"],
  m: ["شهر", "شهران", "أشهر", "شهرًا"],
};

/** «شهر واحد» «شهران» «3 أشهر» «11 شهرًا» */
export function restLabel(r: PlanRest): string {
  const f = FORMS[r.unit];
  if (r.n === 1) return `${f[0]} واحد`;
  if (r.n === 2) return f[1];
  return `${r.n} ${r.n <= 10 ? f[2] : f[3]}`;
}

/** من نص المستخدم: عدد صحيح 1…999، وإلا undefined (لا راحة) */
export function parseRest(text: string, unit: RestUnit): PlanRest | undefined {
  const ar = text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const n = Math.floor(Number(ar.trim()));
  return Number.isFinite(n) && n >= 1 && n <= REST_MAX ? { n, unit } : undefined;
}

function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = m - 1 + n;
  const ny = y + Math.floor(t / 12);
  const nm = ((t % 12) + 12) % 12;
  const last = new Date(ny, nm + 1, 0).getDate();
  return `${ny}-${pad(nm + 1)}-${pad(Math.min(d, last))}`;
}

/** تاريخ انتهاء الراحة (الأشهر تقويمية، ويُقصّ اليوم لآخر الشهر: 31 يناير + شهر = 28/29 فبراير) */
export function addRest(iso: string, r: PlanRest): string {
  return r.unit === "d" ? addDays(iso, r.n) : r.unit === "w" ? addDays(iso, r.n * 7) : addMonths(iso, r.n);
}

export const daysBetween = (a: string, b: string): number =>
  Math.round((new Date(a + "T00:00:00").getTime() - new Date(b + "T00:00:00").getTime()) / 86_400_000);

/** معرّف الجلسة ← تاريخها */
export const sessionDates = (sessions: Pick<ClinicSession, "id" | "date">[]): Map<string, string> => new Map(sessions.map((s) => [s.id, s.date]));

export type Healing = { from: PlanItem; startedOn: string; until: string };

/** الشفاء الذي يحجب البند رقم `index`: راحة البند السابق مباشرة إن كان منجزًا وله جلسة */
export function healingFor(items: PlanItem[], index: number, dates: Map<string, string>): Healing | null {
  const prev = items[index - 1];
  if (!prev || !prev.done || !prev.rest || !prev.sessionId) return null;
  const startedOn = dates.get(prev.sessionId);
  return startedOn ? { from: prev, startedOn, until: addRest(startedOn, prev.rest) } : null;
}

export type EffectiveDue = { due?: string; fromRest: boolean; healing: Healing | null };

/** الاستحقاق الفعلي: الأبعد من `dueOn` وانتهاء الراحة */
export function effectiveDue(items: PlanItem[], index: number, dates: Map<string, string>): EffectiveDue {
  const healing = healingFor(items, index, dates);
  const own = items[index]?.dueOn;
  if (!healing) return { due: own, fromRest: false, healing: null };
  if (!own || healing.until > own) return { due: healing.until, fromRest: true, healing };
  return { due: own, fromRest: false, healing };
}

/** «أقرب موعد تالٍ» لبند: null إن لم تحجبه راحة */
export function earliestNext(plan: Pick<TreatmentPlan, "items">, itemId: string, dates: Map<string, string>): string | null {
  const i = plan.items.findIndex((x) => x.id === itemId);
  return i < 0 ? null : (healingFor(plan.items, i, dates)?.until ?? null);
}

export type HealingWarning = { procedure: string; until: string; restText: string };

/** البنود المربوطة بموعد في `date` وهو قبل انتهاء شفائها (لتحذير الحجز المبكر) */
export function healingConflicts(plans: TreatmentPlan[], itemIds: string[], date: string | undefined, sessions: Pick<ClinicSession, "id" | "date">[]): HealingWarning[] {
  if (!date || !itemIds.length) return [];
  const dates = sessionDates(sessions);
  const out: HealingWarning[] = [];
  for (const pl of plans) {
    pl.items.forEach((it, i) => {
      if (it.done || !itemIds.includes(it.id)) return;
      const h = healingFor(pl.items, i, dates);
      if (h && date < h.until) out.push({ procedure: it.procedure, until: h.until, restText: restLabel(h.from.rest!) });
    });
  }
  return out;
}

// ── الخط الزمني داخل الخطة
export type TLState = "done" | "booked" | "healing" | "late" | "ready";
export type TLRow = {
  id: string;
  index: number;
  procedure: string;
  teeth: string[];
  state: TLState;
  /** منجز: تاريخ الجلسة • محجوز: تاريخ الموعد • شفاء: انتهاؤه • متأخر/جاهز: الاستحقاق إن وُجد */
  date?: string;
  rest?: PlanRest;
  /** أيام الشفاء المتبقية (state=healing) */
  daysLeft?: number;
};
export type Timeline = { rows: TLRow[]; next?: { date: string; procedure: string; healing: boolean } };

/**
 * صفوف الخطة بترتيبها مع حالة كل بند، و«أقرب موعد تالٍ» = أول بند مفتوح غير محجوز بحسب ترتيب الخطة
 * (التاريخ الأبعد من اليوم وانتهاء الشفاء).
 */
export function planTimeline(plan: Pick<TreatmentPlan, "items">, sessions: Pick<ClinicSession, "id" | "date">[], appts: Pick<Appointment, "status" | "date" | "planItemIds">[], today: string): Timeline {
  const dates = sessionDates(sessions);
  const booked = new Map<string, string>();
  for (const a of appts) {
    if ((a.status !== "scheduled" && a.status !== "arrived") || a.date < today) continue;
    for (const id of a.planItemIds ?? []) {
      const cur = booked.get(id);
      if (!cur || a.date < cur) booked.set(id, a.date);
    }
  }
  const rows: TLRow[] = [];
  let next: Timeline["next"];
  plan.items.forEach((it, index) => {
    const base = { id: it.id, index, procedure: it.procedure, teeth: itemTeeth(it), ...(it.rest ? { rest: it.rest } : {}) };
    if (it.done) return void rows.push({ ...base, state: "done", date: it.sessionId ? dates.get(it.sessionId) : undefined });
    const bookedOn = booked.get(it.id);
    if (bookedOn) return void rows.push({ ...base, state: "booked", date: bookedOn });
    const eff = effectiveDue(plan.items, index, dates);
    const healing = !!eff.healing && !!eff.due && eff.due > today && eff.fromRest;
    const state: TLState = healing ? "healing" : eff.due && eff.due < today ? "late" : "ready";
    rows.push({ ...base, state, date: eff.due, ...(healing ? { daysLeft: daysBetween(eff.due!, today) } : {}) });
    if (!next) next = { date: eff.due && eff.due > today ? eff.due : today, procedure: it.procedure, healing };
  });
  return { rows, next };
}
