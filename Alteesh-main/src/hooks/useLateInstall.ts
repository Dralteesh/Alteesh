import { useMemo } from "react";
import { useRole } from "@/hooks/useRole";
import { todayISO } from "@/lib/dates";
import { lateInstallPatients } from "@/lib/linkMoney";
import { useExtras } from "@/store/useExtras";

/** مرضى عليهم قسط متأخر (فارغة لمن لا يرى الأقساط) */
export function useLateInstall(): Set<string> {
  const allowed = useRole().can("clinic_install_plans");
  const plans = useExtras((s) => s.installPlans);
  const today = todayISO();
  return useMemo(() => (allowed ? lateInstallPatients(plans, today) : new Set<string>()), [allowed, plans, today]);
}
