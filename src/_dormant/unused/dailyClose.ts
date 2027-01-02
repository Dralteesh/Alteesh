import { patientBalance } from "@/lib/money/balances";
import type { Appointment, ClinicSession, Payment } from "@/types";

/** الإغلاق اليومي: المقبوض، المستحق الجديد، عدّاد المواعيد، ومن زارنا وبقي عليه رصيد. دالة نقية: لا تعدّل مدخلاتها. */
export function dailyClose(date: string, appointments: Appointment[], sessions: ClinicSession[], payments: Payment[]) {
  const pays = payments.filter((p) => p.date === date);
  const sess = sessions.filter((s) => s.date === date);
  const appts = appointments.filter((a) => a.date === date);
  const collected = pays.reduce((a, p) => a + p.amount, 0);
  const charged = sess.reduce((a, s) => a + s.cost, 0);
  const counts: Record<string, number> = {};
  for (const a of appts) counts[a.status] = (counts[a.status] ?? 0) + 1;
  // مرضى زاروا اليوم (موعد منتهٍ أو جلسة) وما زال عليهم رصيد
  const seen = new Set<string>([...appts.filter((a) => a.status === "done" || a.status === "arrived").map((a) => a.patientId), ...sess.map((s) => s.patientId)]);
  const owing = [...seen]
    .map((id) => ({ id, bal: patientBalance(id, sessions, payments).balance }))
    .filter((x) => x.bal > 0)
    .sort((a, b) => b.bal - a.bal);
  const owingTotal = owing.reduce((a, o) => a + o.bal, 0);
  return { pays, sess, appts, collected, charged, counts, owing, owingTotal };
}
