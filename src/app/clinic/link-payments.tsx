import { toast } from "@/store/ui/useToast";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { TYPE_META } from "@/constants/shiftTypes";
import { useTheme } from "@/hooks/ui/useTheme";
import { fmtDateShort } from "@/lib/common/dates";
import { fmtMoney } from "@/lib/common/format";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import type { Payment } from "@/types";
import { loosePayments, suggestPlan } from "@/lib/money/linkPayments";
import { withAccess } from "@/hooks/clinic/useRole";
import { BBig, BBtn, BChip, BChipRow, BEmpty, BSub, BTile } from "@/components/bento/kit";

/** الدفعات القديمة بلا خطة: اقتراح خطة لكل دفعة وتطبيقها فرديًا أو دفعة واحدة */
function LinkPaymentsScreen() {
  useTheme();
  const green = TYPE_META.private.hex;
  const currency = useSettings((s) => s.currency);
  const payments = useClinic((s) => s.payments);
  const plans = useClinic((s) => s.plans);
  const patients = useClinic((s) => s.patients);
  const updatePayment = useClinic((s) => s.updatePayment);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

  const loose = useMemo(() => loosePayments(payments, plans), [payments, plans]);
  // اختيار المستخدم يتقدّم على المقترح
  const [choice, setChoice] = useState<Record<string, string | undefined>>({});
  const pick = (p: Payment) => (p.id in choice ? choice[p.id] : suggestPlan(p, plans));

  const applyAll = () => {
    let n = 0;
    for (const p of loose) {
      const id = pick(p);
      if (id) {
        updatePayment(p.id, { planId: id });
        n++;
      }
    }
    toast(`رُبطت ${n} دفعة بخططها.`, "success");
  };

  return (
      <Screen title="ربط الدفعات بالخطط" subtitle={`${loose.length} دفعة بلا خطة`} back stats={[{ label: "دفعات بلا خطة", value: loose.length }]}>
        {loose.length === 0 ? (
          <BEmpty icon="check-gold" title="كل الدفعات مربوطة" hint="لا دفعات عامة لمرضى لديهم خطط علاج" />
        ) : (
          <View style={{ gap: 8 }}>
            <BSub numberOfLines={4} size={12}>لكل دفعة خطة مقترحة (أحدث خطة قبل تاريخ الدفعة). غيّرها إن لزم ثم اضغط «ربط»، أو طبّق المقترحات كلها.</BSub>
            <BBtn label="تطبيق كل المقترحات" icon="git-merge-outline" big flex={false} onPress={applyAll} />
            {loose.map((p, i) => {
              const mine = plans.filter((x) => x.patientId === p.patientId);
              const sel = pick(p);
              const tone = "money" as const;
              return (
                <BTile key={p.id} tone={tone} gap={6}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <BBig tone={tone} size={16}>{byId.get(p.patientId)?.name ?? "مريض"}</BBig>
                      <BSub tone={tone} size={12} numberOfLines={1}>{`${fmtDateShort(p.date)}${p.note ? ` • ${p.note}` : ""}`}</BSub>
                    </View>
                    <BBig tone={tone} size={15}>{`+${fmtMoney(p.amount, currency)}`}</BBig>
                  </View>
                  <BChipRow>
                    {mine.map((x) => (
                      <BChip key={x.id} label={x.title} selected={sel === x.id} onPress={() => setChoice((c) => ({ ...c, [p.id]: x.id }))} />
                    ))}
                  </BChipRow>
                  <BBtn label="ربط" icon="link-outline" variant="soft" flex={false} disabled={!sel} onPress={() => sel && updatePayment(p.id, { planId: sel })} style={{ alignSelf: "flex-start" }} />
                </BTile>
              );
            })}
          </View>
        )}
      </Screen>
    );
}

export default withAccess(LinkPaymentsScreen, "clinic_payments", true);
