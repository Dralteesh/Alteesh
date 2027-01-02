// المرحلة 6: دوال نقية للتقارير (scripts/tests/money/test-phase6.ts)
import type { Patient, Payment } from "@/types";

export function doctorsOf(patients: Pick<Patient, "doctorId" | "doctorName">[]) {
  const m = new Map<string, string>();
  for (const p of patients) if (p.doctorId) m.set(p.doctorId, p.doctorName || "طبيب");
  return [...m].map(([id, name]) => ({ id, name }));
}

/** المقبوض مفصولًا حسب عملة الدفع */
export function currencySplit(payments: Pick<Payment, "amount" | "foreign" | "date">[], from: string, to: string) {
  let local = 0;
  let usd = 0;
  for (const p of payments) {
    if (p.date < from || p.date > to) continue;
    if (p.foreign) usd += p.amount < 0 ? -Math.abs(p.foreign.amount) : p.foreign.amount;
    else local += p.amount;
  }
  return { local, usd };
}
