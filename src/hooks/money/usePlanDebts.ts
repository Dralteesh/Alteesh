import { useMemo } from "react";
import { patientPlanFinance, type PlanFin } from "@/lib/money/planFinance";
import { useClinic } from "@/store/clinic/useClinic";
import type { Patient } from "@/types";

export type PlanDebtRow = { patient: Patient; fin: PlanFin };

/** خطط العلاج التي بقي منها مبلغ غير مدفوع (الأكبر أولًا) عبر كل المرضى */
export function usePlanDebts(): PlanDebtRow[] {
  const patients = useClinic((s) => s.patients);
  const plans = useClinic((s) => s.plans);
  const payments = useClinic((s) => s.payments);
  const expenses = useClinic((s) => s.expenses);
  return useMemo(() => {
    const out: PlanDebtRow[] = [];
    // تجميع الخطط والدفعات لكل مريض مرة واحدة (كان كل مريض يمسح كل الدفعات)
    const plansBy = new Map<string, typeof plans>();
    for (const x of plans) {
      const g = plansBy.get(x.patientId);
      if (g) g.push(x);
      else plansBy.set(x.patientId, [x]);
    }
    const paysBy = new Map<string, typeof payments>();
    for (const x of payments) {
      const g = paysBy.get(x.patientId);
      if (g) g.push(x);
      else paysBy.set(x.patientId, [x]);
    }
    for (const p of patients) {
      const mine = plansBy.get(p.id);
      if (!mine) continue;
      for (const fin of patientPlanFinance(mine, paysBy.get(p.id) ?? [], expenses, p.id).plans) if (fin.remaining > 0 && fin.net > 0) out.push({ patient: p, fin });
    }
    return out.sort((a, b) => b.fin.remaining - a.fin.remaining);
  }, [patients, plans, payments, expenses]);
}
