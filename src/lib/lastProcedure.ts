import type { Appointment, ClinicSession } from "@/types";

/**
 * آخر إجراء لكل مريض في مرور واحد (بدل حسابه لكل صف على حدة).
 * القاعدة نفسها كـ`lastProcedure` في plannerProc.ts: من آخر موعد (غير ملغى) أو آخر جلسة، أيّهما أحدث.
 */
export function lastProcedureMap(appointments: Appointment[], sessions: ClinicSession[]): Map<string, string> {
  const best = new Map<string, { key: string; proc: string }>();
  for (const a of appointments) {
    if (a.status === "cancelled" || !a.procedure) continue;
    const key = `${a.date} ${a.startTime}`;
    const cur = best.get(a.patientId);
    if (!cur || key > cur.key) best.set(a.patientId, { key, proc: a.procedure });
  }
  for (const s of sessions) {
    if (!s.procedure) continue;
    const key = `${s.date} 23:59`;
    const cur = best.get(s.patientId);
    if (!cur || key > cur.key) best.set(s.patientId, { key, proc: s.procedure });
  }
  const out = new Map<string, string>();
  for (const [id, v] of best) out.set(id, v.proc);
  return out;
}
