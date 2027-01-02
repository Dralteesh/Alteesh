import { useMemo } from "react";
import { View } from "react-native";
import { LabSpecFields } from "@/components/clinic/lab/LabSpecFields";
import { useExtraDraft, type LiveFlushReg } from "@/components/clinic/live/useExtraDraft";
import { Chip } from "@/components/ui/Chip";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { LAB_STATUS_LABEL } from "@/lib/treatment/labFlow";
import { crownLabTarget, crownSpec, labLockedNote, labSyncPatch, labTargetLine } from "@/lib/visit/liveExtra";
import { PATIENT_TYPES } from "@/lib/patients/patientType";
import { CROWN_STAGES } from "@/lib/patients/typeVisit";
import { useExtras } from "@/store/clinic/useExtras";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import type { Appointment } from "@/types";

/**
 * بطاقة التعويضات: مرحلة التاج ومادته ولون السن (نفس حقلي نموذج المخبر `LabSpecFields`).
 * تُحفظ في `extra.crowns`، وتُنسخ إلى طلب المخبر الهدف **قبل أن يُرسل فقط** (انطباع)؛ ما أُرسل للمخبر لا يتغيّر بصمت وتظهر ملاحظة بذلك.
 * الطلب الهدف: المربوط بالموعد، وإلا الطلب المفتوح الوحيد للمريض (ولسنّ الموعد)؛ أكثر من طلب ← لا تخمين.
 */
export function LiveCrownCard({ appt, reg, canLab }: { appt: Appointment; reg: LiveFlushReg; canLab: boolean }) {
  const chair = useUiPrefs((s) => s.chairMode);
  const labOrders = useExtras((s) => s.labOrders);
  const updateLab = useExtras((s) => s.updateLab);
  const hex = PATIENT_TYPES.crowns.hex;
  const order = useMemo(() => crownLabTarget(labOrders, appt), [labOrders, appt]);

  const { val, has, set } = useExtraDraft(appt, "crowns", reg, (saved) => {
    if (!canLab) return;
    const cur = crownLabTarget(useExtras.getState().labOrders, appt);
    const patch = cur ? labSyncPatch(cur, { material: saved.material, shade: saved.shade }) : undefined;
    if (cur && patch) updateLab(cur.id, patch);
  });

  const stage = val("stage");
  const base = crownSpec({ extra: undefined }, order);
  const spec = { material: has("material") ? val("material") : base.material, shade: has("shade") ? val("shade") : base.shade };
  const locked = canLab ? labLockedNote(order, spec) : undefined;

  return (
    <View>
      <Text w="semi" className="text-sm mb-1">التعويضات</Text>
      <View className="flex-row flex-wrap gap-2 mb-2">
        {CROWN_STAGES.map((x) => (
          <Chip key={x} label={x} color={hex} selected={stage === x} onPress={() => set({ stage: stage === x ? null : x }, true)} />
        ))}
      </View>
      <LabSpecFields material={spec.material} shade={spec.shade} onMaterial={(v) => set({ material: v || null })} onShade={(v) => set({ shade: v || null })} />
      {canLab && order ? (
        <Text className="text-xs text-muted">
          طلب المخبر: {labTargetLine(order, LAB_STATUS_LABEL[order.status] ?? "")}
          {order.status === "impression" ? " — تُنسخ المادة واللون إليه تلقائيًا." : ""}
        </Text>
      ) : null}
      {canLab && !order ? <Text className="text-xs text-muted">لا طلب مخبر مفتوح واحد محدَّد لهذا السن؛ لا يُنسخ شيء.</Text> : null}
      {locked ? <Text className="text-xs mt-1" style={{ color: Clr.warnInk }}>{locked}</Text> : null}
      {chair ? null : <Text className="text-xs text-muted mt-1">تُحفظ تلقائيًا في الموعد.</Text>}
    </View>
  );
}
