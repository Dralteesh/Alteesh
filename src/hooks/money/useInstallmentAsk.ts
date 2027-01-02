import { useRole } from "@/hooks/clinic/useRole";
import { askChoice } from "@/lib/platform/confirmAction";
import { fmtDateShort, todayISO } from "@/lib/common/dates";
import { fmtMoney } from "@/lib/common/format";
import { applyToInstallments, dueInstallPlan } from "@/lib/money/linkMoney";
import { payBlockReason } from "@/lib/treatment/planConsent";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";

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
