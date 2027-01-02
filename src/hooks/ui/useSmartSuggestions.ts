import { useActivePlans } from "@/hooks/clinic/usePlansOn";
import { useMemo } from "react";
import { buildSuggestions, daySummary, type Suggestion } from "@/lib/assistant/smart";
import { toISO } from "@/lib/common/dates";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { usePlanner } from "@/store/personal/usePlanner";
import { useSettings } from "@/store/settings/useSettings";
import { useSmart } from "@/store/ui/useSmart";

/** الاقتراحات الذكية الحالية (تُحسب من بيانات التطبيق كلها، وتتجدد كل دقيقة) */
export function useSmartSuggestions(now: Date, includeDismissed = false): { list: Suggestion[]; hidden: number; summary: string } {
  const tasks = usePlanner((s) => s.tasks);
  const events = usePlanner((s) => s.events);
  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const inventory = useClinic((s) => s.inventory);
  const plans = useActivePlans();
  const installPlans = useExtras((s) => s.installPlans);
  const labOrders = useExtras((s) => s.labOrders);
  const sterilization = useExtras((s) => s.sterilization);
  const waitlist = useExtras((s) => s.waitlist);
  const currency = useSettings((s) => s.currency);
  const dismissedDay = useSmart((s) => s.day);
  const dismissed = useSmart((s) => s.dismissed);
  const minuteKey = Math.floor(now.getTime() / 60000);

  return useMemo(() => {
    const all = buildSuggestions({
      now,
      currency,
      tasks,
      events,
      appointments,
      patients,
      sessions,
      payments,
      inventory,
      plans,
      installPlans,
      labOrders,
      sterilization,
      waitlist,
    });
    const gone = new Set(dismissedDay === toISO(now) ? dismissed : []);
    const list = includeDismissed ? all : all.filter((s) => !gone.has(s.id));
    const summary = daySummary({ now, events, appointments, patients, tasks });
    return { list, hidden: all.length - all.filter((s) => !gone.has(s.id)).length, summary };
    // يُعاد الحساب كل دقيقة أو عند تغيّر البيانات
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minuteKey, currency, tasks, events, appointments, patients, sessions, payments, inventory, plans, installPlans, labOrders, sterilization, waitlist, dismissed, dismissedDay, includeDismissed]);
}
