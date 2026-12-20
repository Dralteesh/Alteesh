import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { REST_UNITS, parseRest } from "@/lib/healing";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { parseAmount } from "@/lib/format";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import type { Dispatch, SetStateAction } from "react";
import type { CostEdit } from "./types";

type Props = { costEdit: CostEdit | null; setCostEdit: Dispatch<SetStateAction<CostEdit | null>> };

export function CostEditSheet({ costEdit, setCostEdit }: Props) {
  const currency = useSettings((s) => s.currency);
  const patchPlanItem = useClinic((s) => s.patchPlanItem);

  return (
    <Sheet visible={!!costEdit} onClose={() => setCostEdit(null)} title="تكلفة البند">
      <Field label={`التكلفة (${currency})`} value={costEdit?.text ?? ""} onChangeText={(v) => setCostEdit((c) => (c ? { ...c, text: v } : c))} keyboardType="decimal-pad" autoFocus />
      <Field label={`خصم على البند (${currency}) — اختياري`} value={costEdit?.disc ?? ""} onChangeText={(v) => setCostEdit((c) => (c ? { ...c, disc: v } : c))} keyboardType="decimal-pad" />
      <Field label="سبب الخصم" value={costEdit?.note ?? ""} onChangeText={(v) => setCostEdit((c) => (c ? { ...c, note: v } : c))} />
      <Field label="فترة الراحة بعد البند — اختياري" value={costEdit?.restN ?? ""} onChangeText={(v) => setCostEdit((c) => (c ? { ...c, restN: v } : c))} keyboardType="decimal-pad" />
      <View className="flex-row gap-2 mb-3">
        {REST_UNITS.map((u) => (
          <Chip key={u.key} label={u.label} selected={(costEdit?.restU ?? "w") === u.key} onPress={() => setCostEdit((c) => (c ? { ...c, restU: u.key } : c))} />
        ))}
      </View>
      <Button
        label="حفظ"
        icon="checkmark"
        type="private"
        onPress={() => {
          if (costEdit) {
            const cost = parseAmount(costEdit.text);
            const disc = Math.min(cost, parseAmount(costEdit.disc));
            patchPlanItem(costEdit.itemId, { cost, discount: disc > 0 ? disc : undefined, discountNote: disc > 0 && costEdit.note.trim() ? costEdit.note.trim() : undefined, rest: parseRest(costEdit.restN ?? "", costEdit.restU ?? "w") });
          }
          setCostEdit(null);
        }}
      />
    </Sheet>
  );
}
