import { useActivePlans } from "@/hooks/clinic/usePlansOn";
import { useMemo } from "react";
import { todayISO } from "@/lib/common/dates";
import { computeNeeds, type NeedRow } from "@/lib/patients/needs";
import { perfTimed } from "@/lib/common/perf";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";

/** «يحتاجون موعدًا» خلال windowDays (الافتراضي 7) — انظر src/lib/patients/needs.ts */
export function useNeeds(windowDays = 7): NeedRow[] {
  const patients = useClinic((s) => s.patients);
  const plans = useActivePlans();
  const appointments = useClinic((s) => s.appointments);
  const sessions = useClinic((s) => s.sessions);
  const labOrders = useExtras((s) => s.labOrders);
  const orthoCases = useExtras((s) => s.orthoCases);
  const waitlist = useExtras((s) => s.waitlist);
  const today = todayISO();
  return useMemo(
    () =>
      perfTimed(
        "يحتاجون موعدًا (الحساب)",
        () => computeNeeds({ patients, plans, appointments, sessions, labOrders, orthoCases, waitlist, today, windowDays }),
        `${patients.length} مريض`,
      ),
    [patients, plans, appointments, sessions, labOrders, orthoCases, waitlist, today, windowDays],
  );
}
