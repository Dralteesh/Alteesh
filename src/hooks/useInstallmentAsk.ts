import { useRole } from "@/hooks/useRole";
import { askChoice } from "@/lib/confirmAction";
import { fmtDateShort, todayISO } from "@/lib/dates";
import { fmtMoney } from "@/lib/format";
import { applyToInstallments, dueInstallPlan } from "@/lib/linkMoney";
import { payBlockReason } from "@/lib/planConsent";
import { useClinic } from "@/store/useClinic";
import { useExtras } from "@/store/useExtras";
import { useSettings } from "@/store/useSettings";
import { toast } from "@/store/useToast";

/** قبل حفظ دفعة: إن كان على المريض قسط يُسأل «تُحسب من القسط؟». `save` يحفظ الدفعة على الخطة المعطاة */
export function useInstallmentAsk() {
  const canInstall = useRole().can("clinic_install_plans", true);
  return (patientId: string, amount: number, save: (planId?: string) => void, date = todayISO()) => {
    const hit = canInstall ? dueInstallPlan(useExtras.getState().installPlans, patientId) : undefined;
    if (!hit) return save();
    const { plan, item } = hit;
    const link = () => {
      const block = payBlockReason(plan.treatmentPlanId);
      if (block) return toast(block, "warn");
      save(plan.treatmentPlanId);
      const paymentId = useClinic.getState().payments[0]?.id;
      if (!paymentId) return;
      const fresh = useExtras.getState().installPlans.find((p) => p.id === plan.id);
      if (fresh) useExtras.getState().updateInstallPlan(plan.id, { items: applyToInstallments(fresh.items, amount, date, paymentId) });
    };
    askChoice(
      "تُحسب من القسط؟",
      `${plan.title}: قسط ${fmtMoney(item.amount, useSettings.getState().currency)} مستحق ${fmtDateShort(item.due)}`,
      ["نعم، من القسط", link],
      ["لا، دفعة عادية", () => save()],
    );
  };
}
