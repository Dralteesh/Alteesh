/**
 * بيانات لوحات العيادة للودجات (دوال نقية بلا مخازن ليسهل اختبارها).
 */
import type { Appointment, ClinicSession, Patient, Payment } from "@/types";

export type BoardRow = { time: string; patient: string; procedure: string; status: Appointment["status"] };
export type DayBoard = { total: number; done: number; rows: BoardRow[] };

const HIDDEN = new Set<Appointment["status"]>(["cancelled", "postponed"]);

/** مواعيد يوم بعينه مرتّبة بالوقت. hideNames: عند قفل التطبيق لا تُعرض الأسماء على شاشة الودجت */
export function dayBoard(
  appointments: Appointment[],
  patients: Patient[],
  date: string,
  opt: { hideNames?: boolean; onlyScheduled?: boolean; max?: number } = {},
): DayBoard {
  const name = new Map(patients.map((p) => [p.id, p.name]));
  const all = appointments
    .filter((a) => a.date === date && !HIDDEN.has(a.status))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const shown = opt.onlyScheduled ? all.filter((a) => a.status === "scheduled") : all;
  return {
    total: shown.length,
    done: shown.filter((a) => a.status === "done").length,
    rows: shown.slice(0, opt.max ?? 6).map((a) => ({
      time: a.startTime,
      patient: opt.hideNames ? "موعد عيادة" : name.get(a.patientId) ?? "مريض",
      procedure: a.procedure,
      status: a.status,
    })),
  };
}

export type MoneyBoard = { collectedToday: number; debtTotal: number; debtors: number };

/** مقبوض اليوم (الاستردادات تُخصم) وإجمالي ذمم المرضى (الرصيد الموجب فقط) */
export function moneyBoard(sessions: ClinicSession[], payments: Payment[], today: string): MoneyBoard {
  const collectedToday = payments.filter((p) => p.date === today).reduce((a, p) => a + p.amount, 0);
  const bal = new Map<string, number>();
  for (const s of sessions) bal.set(s.patientId, (bal.get(s.patientId) ?? 0) + s.cost);
  for (const p of payments) bal.set(p.patientId, (bal.get(p.patientId) ?? 0) - p.amount);
  let debtTotal = 0;
  let debtors = 0;
  for (const v of bal.values()) {
    if (v > 0) {
      debtTotal += v;
      debtors++;
    }
  }
  return { collectedToday, debtTotal, debtors };
}
