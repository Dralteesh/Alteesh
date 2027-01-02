/**
 * رعاية الأطفال (دفعة pedo2: د3 ود4 ود5): دوال نقية بلا React ولا مخازن، قابلة للاختبار.
 * - د3: سجل تعاون الطفل (1–4 بمقياس فرانكل) يُحفظ في `Appointment.extra.pedo.coop` ويظهر قبل الموعد التالي.
 * - د4: تذكير الفلورايد/السدّ كل 6 أشهر من آخر فلورايد/سدّ، يُقترح عند إنهاء أي زيارة لطفل.
 * - د5: مكافأة الطفل بعد الإنهاء (ملصق يدور بحسب رقم الزيارة، دون تخزين).
 */
import { addDays } from "@/lib/common/dates";
import type { Appointment, ApptExtra, ClinicSession } from "@/types";

export type CoopLevel = 1 | 2 | 3 | 4;

/** مقياس فرانكل المبسّط لتعاون الطفل */
export const COOP_LEVELS: { v: CoopLevel; label: string }[] = [
  { v: 1, label: "رفض قاطع" },
  { v: 2, label: "رفض" },
  { v: 3, label: "قبول" },
  { v: 4, label: "قبول تام" },
];

export const isCoop = (v: unknown): v is CoopLevel => v === 1 || v === 2 || v === 3 || v === 4;
export const coopLabel = (v: CoopLevel): string => COOP_LEVELS.find((x) => x.v === v)?.label ?? "";

/** طفل: أقل من 13 سنة (كما في كشف نمط الأطفال) */
export const isChild = (birthYear: number | undefined, nowYear = new Date().getFullYear()): boolean => !!birthYear && nowYear - birthYear < 13;

const visited = (a: Pick<Appointment, "status" | "visitDone">) => a.status === "done" || a.status === "arrived" || !!a.visitDone;
const sortKey = (a: Pick<Appointment, "date" | "startTime">) => `${a.date}T${a.startTime}`;

// ---------------------------------------------------------------- د3: سجل التعاون

/** آخر زيارات سُجّل فيها التعاون، الأحدث أولًا */
export function coopHistory(appts: Appointment[], patientId: string, limit = 3): { date: string; coop: CoopLevel }[] {
  return appts
    .filter((a) => a.patientId === patientId && visited(a) && isCoop(a.extra?.pedo?.coop))
    .sort((a, b) => (sortKey(a) < sortKey(b) ? 1 : -1))
    .slice(0, limit)
    .map((a) => ({ date: a.date, coop: a.extra!.pedo!.coop as CoopLevel }));
}

/** تعاون آخر زيارة مسجّلة، أو undefined */
export const lastCoop = (appts: Appointment[], patientId: string): CoopLevel | undefined => coopHistory(appts, patientId, 1)[0]?.coop;

/** سطر التهيئة قبل الموعد: «آخر تعاون 2/4 (رفض) • هيّئ الجلسة...»، أو null إن لم يُسجَّل شيء */
export function coopHint(appts: Appointment[], patientId: string): string | null {
  const last = lastCoop(appts, patientId);
  if (!last) return null;
  const base = `آخر تعاون ${last}/4 (${coopLabel(last)})`;
  return last <= 2 ? `${base} • هيّئ الجلسة بشرح بسيط وإجراء قصير` : base;
}

/** يضع التعاون (أو يزيله إن كان غير صالح) في إعدادات الموعد دون المساس بحقول النمط الأخرى */
export function setCoop(extra: ApptExtra | undefined, coop: number | undefined): ApptExtra {
  const pedo = { ...(extra?.pedo ?? {}) };
  if (isCoop(coop)) pedo.coop = coop;
  else delete pedo.coop;
  const out: ApptExtra = { ...(extra ?? {}) };
  if (Object.keys(pedo).length) out.pedo = pedo;
  else delete out.pedo;
  return out;
}

// ---------------------------------------------------------------- د4: تذكير الفلورايد

export const FLUORIDE_RX = /فلورايد|فلوريد|سد|سدّ|sealant|fluoride/i;
export const FLUORIDE_DAYS = 180;

/**
 * موعد الفلورايد/السدّ المقترح عند إنهاء زيارة طفل: 6 أشهر من آخر فلورايد/سدّ
 * (وتُحسب هذه الزيارة إن كانت فلورايد/سدًّا)، وإلا 6 أشهر من الزيارة. لا يسبق اليوم.
 */
export function fluorideSuggestion(i: { appt: Appointment; sessions: ClinicSession[]; today: string }): { due: string; hint: string } {
  const { appt, today } = i;
  const dates = i.sessions.filter((s) => s.patientId === appt.patientId && FLUORIDE_RX.test(s.procedure)).map((s) => s.date);
  if (FLUORIDE_RX.test(`${appt.procedure} ${appt.extra?.pedo?.work ?? ""}`)) dates.push(appt.date);
  dates.sort();
  const last = dates[dates.length - 1];
  const due = addDays(last ?? appt.date, FLUORIDE_DAYS);
  if (due < today) return { due: today, hint: "تأخّر الفلورايد/السدّ (كل 6 أشهر)" };
  return { due, hint: last ? "بعد 6 أشهر من آخر فلورايد/سدّ" : "بعد 6 أشهر" };
}

// ---------------------------------------------------------------- د5: مكافأة الطفل

export const STICKERS = ["⭐", "🦷", "🏅", "🚀", "🦄", "🌈", "🎈", "🐯"];

export type Reward = { sticker: string; title: string; text: string };

/** رقم هذه الزيارة للطفل: الزيارات المنتهية السابقة + هذه (لا تُحسب هذه الزيارة مرتين) */
export function childVisitNumber(appts: Appointment[], patientId: string, apptId: string): number {
  return appts.filter((a) => a.patientId === patientId && a.id !== apptId && visited(a)).length + 1;
}

/** المكافأة: ملصق يدور بحسب رقم الزيارة، ورسالة تناسب تعاون اليوم (إن سُجّل) */
export function rewardFor(i: { name: string; visitNo: number; coop?: number }): Reward {
  const first = i.name.trim().split(/\s+/)[0] || "";
  const n = Math.max(1, Math.floor(i.visitNo));
  const sticker = STICKERS[(n - 1) % STICKERS.length];
  const low = isCoop(i.coop) && i.coop <= 2;
  return {
    sticker,
    title: low ? `بطل يا ${first}!` : `أحسنت يا ${first}!`,
    text: low ? `جئتَ وكنتَ شجاعًا، والمرة القادمة أسهل. ملصقك رقم ${n}` : `هذا ملصقك رقم ${n}، نراك في الزيارة القادمة`,
  };
}
