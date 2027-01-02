/**
 * دفعة ortho2 (البند 11): ب3 عدّاد مدة العلاج • ب5 قسط التقويم عند إنهاء الزيارة (في آخر الملف).
 * دفعة ortho1 (البند 10): ب1 زيارة تقويم بنقرة • ب2 تسلسل الأسلاك وموضع المريض فيه.
 * دوال نقية بلا React ولا مخازن، وبلا تغيير في شكل البيانات: السلك والمطاط يُقرآن مما هو محفوظ أصلًا
 * (إعدادات الموعد `extra.ortho` وسجل `OrthoCase.visits`).
 */
import type { Appointment, ApptExtra, ClinicSession } from "@/types";
import type { InstallPlan, InstallmentItem, OrthoCase } from "@/types/extras";
import { fmtDateShort } from "@/lib/common/dates";
import { orthoNextVisit } from "@/lib/patients/patientType";

// ───────────────────────────── ب2: تسلسل الأسلاك

/** التسلسل المعتاد (من الأرقّ إلى الأقسى). عدّله هنا إن اختلف بروتوكول العيادة */
export const WIRE_SEQUENCE = [".012 NiTi", ".014 NiTi", ".016 NiTi", ".018 NiTi", ".016×.022 NiTi", ".017×.025 NiTi", ".019×.025 NiTi", ".019×.025 SS"];

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** تطبيع نص السلك للمقارنة: أرقام عربية، x وX و* ← ×، حذف المسافات، صفر قبل النقطة، توحيد الاسم */
export function normWire(s: string | undefined): string {
  if (!s) return "";
  let t = s
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .toLowerCase()
    .replace(/[x*]/g, "×")
    .replace(/\s+/g, "");
  t = t.replace(/(^|[^\d])0\./g, "$1.").replace(/ni-?ti|nitinol|نيتي|تيتانيوم/g, "niti").replace(/ss|steel|stainless|ستانلس|ستانليس|ستيل|فولاذ/g, "ss");
  return t;
}

/** المقاس فقط (دون الخامة): «.016» أو «.016×.022» */
function wireSize(n: string): string {
  return n.replace(/niti|ss/g, "");
}

/** رقم السلك في التسلسل (من 0)، أو -1 إن لم يُعرف. يطابق المقاس والخامة، وإن غابت الخامة فالمقاس وحده (الأول) */
export function wireIndex(wire: string | undefined): number {
  const n = normWire(wire);
  if (!n) return -1;
  const exact = WIRE_SEQUENCE.findIndex((w) => normWire(w) === n);
  if (exact >= 0) return exact;
  const size = wireSize(n);
  if (!size || size !== n) return -1;
  return WIRE_SEQUENCE.findIndex((w) => wireSize(normWire(w)) === size);
}

export type WireProgress = {
  /** السلك الحالي كما كُتب */
  current: string;
  /** رقمه في التسلسل (1…) أو undefined إن لم يُعرف */
  step?: number;
  total: number;
  /** السلك التالي في التسلسل (بعد الحالي) إن وُجد */
  next?: string;
  /** وصل لآخر التسلسل */
  last: boolean;
};

export function wireProgress(wire: string | undefined): WireProgress | undefined {
  const w = wire?.trim();
  if (!w) return undefined;
  const i = wireIndex(w);
  if (i < 0) return { current: w, total: WIRE_SEQUENCE.length, last: false };
  return { current: w, step: i + 1, total: WIRE_SEQUENCE.length, next: WIRE_SEQUENCE[i + 1], last: i >= WIRE_SEQUENCE.length - 1 };
}

// ───────────────────────────── السلك/المطاط/الملاحظة من آخر زيارة

type Seen = { date: string; wire?: string; elastics?: string; nextWeeks?: number; note?: string };

/** يستخرج «سلك X» و«مطاطات Y» من نص «ما أُجري» المحفوظ في سجل الزيارة (انظر visitPlan) */
export function parseOrthoDone(done: string | undefined): { wire?: string; elastics?: string } {
  const out: { wire?: string; elastics?: string } = {};
  for (const part of (done ?? "").split("•").map((x) => x.trim())) {
    if (part.startsWith("سلك ")) out.wire = part.slice(4).trim() || undefined;
    else if (part.startsWith("مطاطات ")) out.elastics = part.slice(7).trim() || undefined;
  }
  return out;
}

const visited = (a: Appointment) => a.status === "done" || a.status === "arrived" || !!a.visitDone;

/** زيارات التقويم السابقة للمريض (من المواعيد المنجزة وسجل الحالة) من الأقدم للأحدث */
function seenVisits(oc: OrthoCase | undefined, appts: Appointment[], patientId: string): Seen[] {
  const out: Seen[] = [];
  for (const a of appts) {
    if (a.patientId !== patientId || !visited(a) || !a.extra?.ortho) continue;
    const o = a.extra.ortho;
    out.push({ date: a.date, wire: o.wire, elastics: o.elastics, nextWeeks: o.nextWeeks });
  }
  for (const v of oc?.visits ?? []) {
    const p = parseOrthoDone(v.done);
    out.push({ date: v.date, wire: p.wire, elastics: p.elastics, note: v.note });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** آخر قيمة غير فارغة لحقل (الأحدث أولًا) */
const latest = <K extends keyof Seen>(list: Seen[], k: K): Seen[K] | undefined => {
  for (let i = list.length - 1; i >= 0; i--) if (list[i][k] !== undefined && list[i][k] !== "") return list[i][k];
  return undefined;
};

export type OrthoState = {
  wire?: string;
  elastics?: string;
  nextWeeks?: number;
  /** ملاحظة آخر زيارة (إن كُتبت) */
  note?: string;
  lastDate?: string;
  progress?: WireProgress;
  /** عدد زيارات التقويم المسجّلة */
  visits: number;
};

/** حالة التقويم الآن: السلك الحالي وموضعه في التسلسل، المطاطات، وملاحظة آخر زيارة */
export function orthoState(oc: OrthoCase | undefined, appts: Appointment[], patientId: string): OrthoState {
  const list = seenVisits(oc, appts, patientId);
  const wire = latest(list, "wire");
  const lastNoted = [...list].reverse().find((v) => v.note);
  return {
    wire,
    elastics: latest(list, "elastics"),
    nextWeeks: latest(list, "nextWeeks"),
    note: lastNoted?.note,
    lastDate: list[list.length - 1]?.date,
    progress: wireProgress(wire),
    visits: list.length,
  };
}

// ───────────────────────────── ب1: زيارة تقويم بنقرة

export type OrthoQuickVisit = {
  label: string;
  procedure: string;
  durationMin: number;
  extra: ApptExtra;
  /** يملأ «ملاحظات الموعد» بتذكير من آخر زيارة */
  notes?: string;
  /** تاريخ مقترح (لا يسبق اليوم) أو undefined ليختاره الطبيب */
  date?: string;
};

/**
 * زيارة «تفعيل» جاهزة: نفس السلك والمطاط والفترة من آخر زيارة، وملاحظتها تذكيرًا.
 * `upgrade` يجعلها «تبديل سلك» إلى التالي في التسلسل بدل البقاء على السلك نفسه.
 */
export function orthoQuickVisit(i: { oc: OrthoCase | undefined; appts: Appointment[]; sessions?: ClinicSession[]; patientId: string; today: string; upgrade?: boolean }): OrthoQuickVisit {
  const st = orthoState(i.oc, i.appts, i.patientId);
  const upgrade = !!i.upgrade && !!st.progress?.next;
  const wire = upgrade ? st.progress!.next : st.wire;
  const work = upgrade ? "تبديل سلك" : "تفعيل";
  const ortho: NonNullable<ApptExtra["ortho"]> = { work };
  if (wire) ortho.wire = wire;
  if (st.elastics) ortho.elastics = st.elastics;
  if (st.nextWeeks) ortho.nextWeeks = st.nextWeeks;
  const last = st.lastDate;
  const sug = last ? orthoNextVisit(last, st.nextWeeks ?? 5).date : undefined;
  return {
    label: upgrade ? `تبديل السلك إلى ${wire}` : wire ? `زيارة تفعيل (${wire})` : "زيارة تفعيل",
    procedure: `تقويم - ${work}`,
    durationMin: 20,
    extra: { ortho },
    notes: st.note ? `من آخر زيارة: ${st.note}` : undefined,
    date: sug && sug >= i.today ? sug : undefined,
  };
}

// ───────────────────────────── ب3: عدّاد مدة العلاج

const monthsOf = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;

/** عدد الأشهر الكاملة بين تاريخين (من a إلى b)؛ سالب إن سبق b التاريخ a */
export function monthsBetween(a: string, b: string): number {
  let m = monthsOf(b) - monthsOf(a);
  if (Number(b.slice(8, 10)) < Number(a.slice(8, 10))) m -= 1;
  return m;
}

/** يضيف أشهرًا لتاريخ (اليوم يُقصّ لآخر الشهر إن لزم: 31 يناير + شهر = 28/29 فبراير) */
export function addMonthsISO(iso: string, n: number): string {
  const total = monthsOf(iso) + n;
  const y = Math.floor(total / 12);
  const mo = total - y * 12;
  const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  const d = Math.min(Number(iso.slice(8, 10)), last);
  return `${y}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** مدة العلاج المكتوبة في الخطة («18 شهر» أو «١٨ شهرًا»؛ الصيغ الأخرى غير مدعومة): عدد أشهر معقول أو undefined */
export function planMonths(plan: string | undefined): number | undefined {
  if (!plan) return undefined;
  const t = plan.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
  const m = /(\d{1,2})\s*(?:شهر|أشهر|اشهر|شهرا|شهرًا)/.exec(t);
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= 60 ? n : undefined;
}

export type OrthoDuration = {
  start: string;
  /** شهر العلاج الحالي (1 = الشهر الأول) */
  month: number;
  /** إجمالي الأشهر المتوقعة (من تاريخ الانتهاء أو الخطة) */
  totalMonths?: number;
  /** التاريخ المتوقع للإزالة */
  expectedEnd?: string;
  /** تجاوز التاريخ المتوقع */
  late: boolean;
  lateDays: number;
};

/**
 * مدة العلاج: البداية من «بدء العلاج» في ملف الحالة وإلا أقدم زيارة تقويم معروفة.
 * المتوقع للإزالة: «انتهاء العلاج» إن كُتب، وإلا مدة بالأشهر مكتوبة في «خطة المعالجة» (مثل «18 شهر») من البداية.
 */
export function orthoDuration(i: { oc: OrthoCase | undefined; appts: Appointment[]; patientId: string; today: string }): OrthoDuration | undefined {
  const first = seenVisits(i.oc, i.appts, i.patientId)[0]?.date;
  const start = i.oc?.startDate || first;
  if (!start || start > i.today) return undefined;
  const expectedEnd = i.oc?.endDate || (planMonths(i.oc?.plan) ? addMonthsISO(start, planMonths(i.oc?.plan)!) : undefined);
  const totalMonths = expectedEnd && expectedEnd > start ? Math.max(1, Math.round(monthsBetween(start, expectedEnd))) : undefined;
  const lateDays = expectedEnd && i.today > expectedEnd ? Math.round((Date.parse(i.today + "T00:00:00Z") - Date.parse(expectedEnd + "T00:00:00Z")) / 86400000) : 0;
  return { start, month: monthsBetween(start, i.today) + 1, totalMonths, expectedEnd, late: lateDays > 0, lateDays };
}

/** سطر العرض: «الشهر 8 من 18 • المتوقع للإزالة ...» أو تنبيه التأخر */
export function durationLine(d: OrthoDuration): string {
  const head = d.totalMonths ? `الشهر ${d.month} من ${d.totalMonths}` : `الشهر ${d.month} من العلاج`;
  if (!d.expectedEnd) return `${head} (بدأ ${fmtDateShort(d.start)})`;
  if (d.late) {
    const m = Math.floor(d.lateDays / 30);
    const by = m >= 1 ? `${m} ${m === 1 ? "شهر" : "أشهر"}` : `${d.lateDays} ${d.lateDays === 1 ? "يوم" : "يومًا"}`;
    return `${head} • تأخر عن موعد الإزالة المتوقع (${fmtDateShort(d.expectedEnd)}) بنحو ${by}`;
  }
  return `${head} • المتوقع للإزالة ${fmtDateShort(d.expectedEnd)}`;
}

// ───────────────────────────── ب5: قسط التقويم عند إنهاء الزيارة

const ORTHO_RX = /تقويم|براكيت|ortho/i;

export type DueInstallment = { plan: InstallPlan; item: InstallmentItem; late: boolean };

/**
 * القسط الذي يُعرض سؤاله عند إنهاء زيارة تقويم: أول قسط غير مسدَّد (الأقدم استحقاقًا) من خطة تقسيط المريض.
 * خطة عنوانها يذكر التقويم تُفضَّل؛ وإلا فخطة التقسيط الوحيدة ذات الأقساط المفتوحة؛ ومع خطط متعددة غير مسمّاة لا اقتراح (لا تخمين).
 */
export function dueOrthoInstallment(plans: InstallPlan[], patientId: string, today: string): DueInstallment | undefined {
  const open = plans.filter((p) => p.patientId === patientId && p.items.some((i) => !i.paidOn));
  const pick = open.filter((p) => ORTHO_RX.test(p.title))[0] ?? (open.length === 1 ? open[0] : undefined);
  if (!pick) return undefined;
  const item = [...pick.items].filter((i) => !i.paidOn).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))[0];
  return item ? { plan: pick, item, late: item.due < today } : undefined;
}

/** هل هذه الزيارة زيارة تقويم؟ (للسؤال عن القسط) */
export const isOrthoVisit = (appt: Pick<Appointment, "procedure" | "extra">): boolean => !!appt.extra?.ortho || ORTHO_RX.test(appt.procedure);
