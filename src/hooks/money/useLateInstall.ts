import { useMemo } from "react";
import { useRole } from "@/hooks/clinic/useRole";
import { todayISO } from "@/lib/common/dates";
import { lateInstallPatients } from "@/lib/money/linkMoney";
import { useExtras } from "@/store/clinic/useExtras";

/** مرضى عليهم قسط متأخر (فارغة لمن لا يرى الأقساط) */
export function useLateInstall(): Set<string> {
  const allowed = useRole().can("clinic_install_plans");
  const plans = useExtras((s) => s.installPlans);
  const today = todayISO();
  return useMemo(() => (allowed ? lateInstallPatients(plans, today) : new Set<string>()), [allowed, plans, today]);
}
