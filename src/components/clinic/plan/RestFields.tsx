import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { REST_UNITS, parseRest, restLabel } from "@/lib/treatment/healing";
import { useClinic } from "@/store/clinic/useClinic";
import type { PlanRest, RestUnit } from "@/types";
import { useEffect, useState } from "react";

/** المرحلة 4: حقل «فترة الراحة بعد هذا البند» (عدد + وحدة). فارغ = بلا راحة */
export function RestFields({ n, unit, onN, onUnit }: { n: string; unit: RestUnit; onN: (v: string) => void; onUnit: (u: RestUnit) => void }) {
  const green = TYPE_META.private.hex;
  return (
    <FieldRow label="فترة الراحة بعد هذا البند قبل التالي (اختياري)">
      <View className="flex-row items-center gap-2">
        <View style={{ width: 90 }}>
          <Field label="" value={n} onChangeText={onN} keyboardType="number-pad" placeholder="مثال: 3" />
        </View>
        {REST_UNITS.map((u) => (
          <Chip key={u.id} label={u.label} selected={unit === u.id} color={green} onPress={() => onUnit(u.id)} />
        ))}
      </View>
    </FieldRow>
  );
}

/** تعديل راحة بند موجود (يُفتح من سطر البند). تفريغ الحقل يزيل الراحة */
export function RestSheet({ itemId, current, onClose }: { itemId: string | null; current?: PlanRest; onClose: () => void }) {
  const patch = useClinic((s) => s.patchPlanItem);
  const [n, setN] = useState("");
  const [unit, setUnit] = useState<RestUnit>("w");
  useEffect(() => {
    if (itemId) {
      setN(current ? String(current.n) : "");
      setUnit(current?.unit ?? "w");
    }
  }, [itemId]);
  const parsed = parseRest(n, unit);
  return (
    <Sheet visible={!!itemId} onClose={onClose} title="فترة الراحة">
      <Text className="text-xs text-muted leading-5 mb-2">المدة بعد إنجاز هذا البند قبل البند الذي يليه مباشرة في الخطة (مثل ثلاثة أشهر بعد الزرع). تُحسب من تاريخ الجلسة وتظهر في «يحتاجون موعدًا».</Text>
      <RestFields n={n} unit={unit} onN={setN} onUnit={setUnit} />
      {n.trim() && !parsed ? <Text className="text-xs mb-2" style={{ color: "#DC2626" }}>اكتب عددًا صحيحًا من 1 إلى 999.</Text> : null}
      {parsed ? <Text className="text-xs text-muted mb-2">الراحة: {restLabel(parsed)}</Text> : null}
      <Button
        label={n.trim() ? "حفظ" : "بلا راحة"}
        icon="checkmark"
        type="private"
        onPress={() => {
          if (!itemId || (n.trim() && !parsed)) return;
          patch(itemId, { rest: parsed });
          onClose();
        }}
      />
    </Sheet>
  );
}
