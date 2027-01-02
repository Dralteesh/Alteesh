// «بند الخطة» في نموذج طلب المخبر (الشكلان): يقترح بنود التاج/الجسر المفتوحة للمريض، والبند الوحيد يُختار تلقائيًا.
// اختيار البند يملأ السنّ إن كان فارغًا، ويُحفظ الربط مع الطلب (خطة الربط هـ1).
import { useActivePlans } from "@/hooks/clinic/usePlansOn";
import { useEffect, useMemo, useRef } from "react";
import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { Text } from "@/components/ui/Text";
import { itemTeeth } from "@/lib/treatment/clinicLink";
import { labPlanCandidates, labToothOf, type LabLink } from "@/lib/treatment/labLink";
import { useClinic } from "@/store/clinic/useClinic";

type Props = {
  patientId?: string;
  tooth: string;
  value?: LabLink;
  onChange: (link: LabLink | undefined, tooth?: string) => void;
};

export function LabPlanLink({ patientId, tooth, value, onChange }: Props) {
  const plans = useActivePlans();
  const cands = useMemo(() => (patientId ? labPlanCandidates(plans, patientId, tooth) : []), [plans, patientId, tooth]);
  // إن أزال المستخدم الاختيار بنفسه فلا نعيد اختياره تلقائيًا
  const dismissed = useRef(false);
  useEffect(() => {
    dismissed.current = false;
  }, [patientId]);
  useEffect(() => {
    if (value && !cands.some((c) => c.item.id === value.planItemId)) return onChange(undefined);
    if (!value && !dismissed.current && cands.length === 1) {
      const c = cands[0];
      onChange({ planId: c.plan.id, planItemId: c.item.id }, tooth.trim() ? undefined : labToothOf(c.item));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cands, value?.planItemId]);

  if (!cands.length) return null;
  return (
    <View className="mb-3">
      <Text w="semi" className="text-sm mb-1">بند الخطة (اختياري)</Text>
      <View className="flex-row flex-wrap gap-2">
        {cands.map((c) => {
          const t = itemTeeth(c.item);
          const on = value?.planItemId === c.item.id;
          return (
            <Chip
              key={c.item.id}
              label={`${c.item.procedure}${t.length ? ` • سن ${t.join("،")}` : ""}`}
              selected={on}
              onPress={() => {
                if (on) {
                  dismissed.current = true;
                  return onChange(undefined);
                }
                onChange({ planId: c.plan.id, planItemId: c.item.id }, tooth.trim() ? undefined : labToothOf(c.item));
              }}
            />
          );
        })}
      </View>
      <Text className="text-xs text-muted mt-1">يربط الطلب ببند الخطة فيعرف الموعد والخطة متى وصل العمل.</Text>
    </View>
  );
}
