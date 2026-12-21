import { toast } from "@/store/useToast";
import { Clr } from "@/design/ui";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { useTheme } from "@/hooks/useTheme";
import { fmtDateShort } from "@/lib/dates";
import { fmtMoney } from "@/lib/format";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import type { Payment, TreatmentPlan } from "@/types";
import { withAccess } from "@/hooks/useRole";
import { useClinicBento } from "@/hooks/useBento";
import { toneAt } from "@/design/bento";
import { BBig, BBtn, BChip, BChipRow, BEmpty, BSub, BTile } from "@/components/bento/kit";

/** الخطة المقترحة لدفعة: أحدث خطة أُنشئت قبل تاريخ الدفعة، وإلا أقدم خطة للمريض */
function suggestPlan(pay: Payment, plans: TreatmentPlan[]): string | undefined {
  const mine = plans.filter((p) => p.patientId === pay.patientId).sort((a, b) => a.createdAt - b.createdAt);
  if (!mine.length) return undefined;
  const at = new Date(`${pay.date}T23:59:59`).getTime();
  const before = mine.filter((p) => p.createdAt <= at);
  return (before.length ? before[before.length - 1] : mine[0]).id;
}

/** الدفعات القديمة بلا خطة: اقتراح خطة لكل دفعة وتطبيقها فرديًا أو دفعة واحدة */
function LinkPaymentsScreen() {
  useTheme();
  const bento = useClinicBento();
  const green = TYPE_META.private.hex;
  const currency = useSettings((s) => s.currency);
  const payments = useClinic((s) => s.payments);
  const plans = useClinic((s) => s.plans);
  const patients = useClinic((s) => s.patients);
  const updatePayment = useClinic((s) => s.updatePayment);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

  const planIds = useMemo(() => new Set(plans.map((p) => p.id)), [plans]);
  // دفعات بلا خطة (أو خطتها محذوفة) لمرضى لديهم خطط
  const loose = useMemo(() => payments.filter((p) => !p.refund && (!p.planId || !planIds.has(p.planId)) && plans.some((x) => x.patientId === p.patientId)), [payments, plans, planIds]);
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

  if (bento) {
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
              const tone = toneAt(i);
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

  return (
    <Screen title="ربط الدفعات بالخطط" subtitle={`${loose.length} دفعة بلا خطة`} back>
      {loose.length === 0 ? (
        <EmptyState icon="checkmark-done-outline" title="كل الدفعات مربوطة" hint="لا دفعات عامة لمرضى لديهم خطط علاج" />
      ) : (
        <>
          <Text className="text-xs text-muted mb-3 leading-5">لكل دفعة خطة مقترحة (أحدث خطة قبل تاريخ الدفعة). غيّرها إن لزم ثم اضغط «ربط»، أو طبّق المقترحات كلها.</Text>
          <Button label="تطبيق كل المقترحات" icon="git-merge-outline" type="private" onPress={applyAll} />
          <View className="mt-3">
            {loose.map((p) => {
              const mine = plans.filter((x) => x.patientId === p.patientId);
              const sel = pick(p);
              return (
                <Card key={p.id} className="mb-2">
                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 pe-2">
                      <Text w="semi" numberOfLines={1}>{byId.get(p.patientId)?.name ?? "مريض"}</Text>
                      <Text className="text-xs text-muted">
                        {fmtDateShort(p.date)}
                        {p.note ? ` • ${p.note}` : ""}
                      </Text>
                    </View>
                    <Text w="bold" style={{ color: Clr.good }}>+{fmtMoney(p.amount, currency)}</Text>
                  </View>
                  <View className="flex-row flex-wrap gap-2 mt-2">
                    {mine.map((x) => (
                      <Chip key={x.id} label={x.title} selected={sel === x.id} color={green} onPress={() => setChoice((c) => ({ ...c, [p.id]: x.id }))} />
                    ))}
                  </View>
                  <View className="mt-2 self-start">
                    <Button small label="ربط" icon="link-outline" variant="soft" type="private" disabled={!sel} onPress={() => sel && updatePayment(p.id, { planId: sel })} />
                  </View>
                </Card>
              );
            })}
          </View>
        </>
      )}
    </Screen>
  );
}

export default withAccess(LinkPaymentsScreen, "clinic_payments", true);
