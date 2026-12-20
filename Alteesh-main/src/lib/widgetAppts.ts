/**
 * المواعيد التالية لودجت سطح المكتب (منطق نقي بلا React، يُختبر في Node):
 * مواعيد اليوم غير المنتهية (مجدولة أو «وصل»)، مرتّبة بالوقت، ومن لم ينتهِ وقتها بعد، حتى `limit`.
 * اسم المريض يُؤخذ من قائمة المرضى؛ مريض محذوف يظهر «مريض».
 */
import type { Appointment, Patient } from "@/types";

export const WIDGET_APPT_LIMIT = 4;

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : NaN;
};

export type WidgetApptRow = { id: string; name: string; time: string };

export function pickNextAppointments(
  appointments: Pick<Appointment, "id" | "patientId" | "date" | "startTime" | "durationMin" | "status">[],
  patients: Pick<Patient, "id" | "name">[],
  now: Date,
  limit = WIDGET_APPT_LIMIT,
): WidgetApptRow[] {
  const today = iso(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const names = new Map(patients.map((p) => [p.id, p.name]));
  return appointments
    .filter((a) => a.date === today && (a.status === "scheduled" || a.status === "arrived"))
    .map((a) => ({ a, start: mins(a.startTime) }))
    .filter((x) => Number.isFinite(x.start) && x.start + Math.max(0, x.a.durationMin || 0) > nowMin)
    .sort((x, y) => x.start - y.start || x.a.id.localeCompare(y.a.id))
    .slice(0, Math.max(0, limit))
    .map(({ a }) => ({ id: a.id, name: names.get(a.patientId) || "مريض", time: a.startTime }));
}
