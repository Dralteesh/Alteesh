import { useState, useEffect } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { parseAmount } from "@/lib/common/format";
import { distributeDiscount } from "@/lib/money/planFinance";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { notify } from "./notify";

export function DiscountSheet({ planId, onClose }: { planId: string | null; onClose: () => void }) {
  const currency = useSettings((s) => s.currency);
  const plan = useClinic((s) => s.plans.find((x) => x.id === planId));
  const patchPlanItem = useClinic((s) => s.patchPlanItem);
  const [discMode, setDiscMode] = useState<"percent" | "amount">("percent");
  const [discVal, setDiscVal] = useState("");
  const [discNote, setDiscNote] = useState("");
  const green = TYPE_META.private.hex;
  useEffect(() => {
    if (planId) {
      setDiscMode("percent");
      setDiscVal("");
      setDiscNote("");
    }
  }, [planId]);

  const applyPlanDiscount = () => {
    const v = parseAmount(discVal);
    if (!plan || v <= 0) return notify("اكتب قيمة الخصم");
    const map = distributeDiscount(plan.items, discMode, v, discNote.trim());
    if (!map.size) return notify("الخصم يُطبَّق على البنود غير المنجزة فقط.");
    for (const [id, d] of map) patchPlanItem(id, d);
    onClose();
  };

  return (
    <Sheet visible={!!planId} onClose={onClose} title="خصم على الخطة">
      <Text className="text-xs text-muted mb-2">يُوزَّع بالتناسب على البنود غير المنجزة فقط، ويظهر على كل بند.</Text>
      <View className="flex-row gap-2 mb-3">
        <Chip label="نسبة ٪" selected={discMode === "percent"} color={green} onPress={() => setDiscMode("percent")} />
        <Chip label={`مبلغ (${currency})`} selected={discMode === "amount"} color={green} onPress={() => setDiscMode("amount")} />
      </View>
      <Field label={discMode === "percent" ? "النسبة ٪" : `المبلغ (${currency})`} value={discVal} onChangeText={setDiscVal} keyboardType="decimal-pad" autoFocus />
      <Field label="سبب الخصم" value={discNote} onChangeText={setDiscNote} placeholder="مثال: زميل / قريب / عرض" />
      <Button label="تطبيق الخصم" icon="checkmark" type="private" onPress={applyPlanDiscount} />
    </Sheet>
  );
}
