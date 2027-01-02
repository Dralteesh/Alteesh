import { useMemo, useState } from "react";
import { doctorsOf } from "@/lib/money/reportScope";
import { useClinic } from "@/store/clinic/useClinic";

/** بيانات التقارير مفلترة حسب طبيب المريض. المصاريف لا تُنسب لطبيب فتُستثنى عند الفلترة */
export function useReportScope() {
  const allPatients = useClinic((s) => s.patients);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const appointments = useClinic((s) => s.appointments);
  const expenses = useClinic((s) => s.expenses);
  const plans = useClinic((s) => s.plans);
  const [doctor, setDoctor] = useState<string | null>(null);
  const doctors = useMemo(() => doctorsOf(allPatients), [allPatients]);
  const data = useMemo(() => {
    if (!doctor) return { patients: allPatients, sessions, payments, appointments, expenses, plans };
    const patients = allPatients.filter((p) => p.doctorId === doctor);
    const ids = new Set(patients.map((p) => p.id));
    const mine = <T extends { patientId: string }>(l: T[]) => l.filter((x) => ids.has(x.patientId));
    return { patients, sessions: mine(sessions), payments: mine(payments), appointments: mine(appointments), expenses: [] as typeof expenses, plans: mine(plans) };
  }, [doctor, allPatients, sessions, payments, appointments, expenses, plans]);
  return { ...data, doctor, setDoctor, doctors };
}
