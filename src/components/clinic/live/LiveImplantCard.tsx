import { useMemo } from "react";
import { View } from "react-native";
import { LiveFillRow } from "@/components/clinic/live/LiveFillRow";
import { useExtraDraft, type LiveFlushReg } from "@/components/clinic/live/useExtraDraft";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { TORQUES, fillFromLast } from "@/lib/visit/liveExtra";
import { PATIENT_TYPES } from "@/lib/patients/patientType";
import { IMPLANT_STAGES, remembered } from "@/lib/patients/typeVisit";
import { useClinic } from "@/store/clinic/useClinic";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import type { Appointment } from "@/types";

/**
 * بطاقة الزرع: المرحلة والنظام والقياس والعزم (و Lot في الجراحة) داخل الجلسة، تُحفظ في `extra.implant`.
 * «املأ من آخر جلسة» يملأ النظام والقياس الفارغين مما استعمله الطبيب سابقًا (من المواعيد المنجزة، دون موعد اليوم نفسه).
 * العزم والـLot خاصان بالجلسة فلا يُقترحان من الماضي.
 */
export function LiveImplantCard({ appt, reg }: { appt: Appointment; reg: LiveFlushReg }) {
  const chair = useUiPrefs((s) => s.chairMode);
  const appointments = useClinic((s) => s.appointments);
  const hex = PATIENT_TYPES.implant.hex;
  const { val, set, shown } = useExtraDraft(appt, "implant", reg);
  const mem = useMemo(() => remembered(appointments.filter((a) => a.id !== appt.id), "implant", appt.patientId), [appointments, appt.id, appt.patientId]);
  const fill = fillFromLast("implant", shown, mem);
  const stage = val("stage");
  const torque = val("torque");

  return (
    <View>
      <Text w="semi" className="text-sm mb-1">الزرع</Text>
      <View className="flex-row flex-wrap gap-2 mb-2">
        {IMPLANT_STAGES.map((x) => (
          <Chip key={x} label={x} color={hex} selected={stage === x} onPress={() => set({ stage: stage === x ? null : x }, true)} />
        ))}
      </View>
      <LiveFillRow items={fill} hex={hex} onFill={(p) => set(p, true)} />
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Field label="نظام الزرعة" value={val("system")} onChangeText={(v) => set({ system: v || null })} />
        </View>
        <View className="flex-1">
          <Field label="القياس" value={val("size")} onChangeText={(v) => set({ size: v || null })} placeholder="4.1×10" />
        </View>
      </View>
      <Text w="semi" className="text-sm mb-1">العزم</Text>
      <View className="flex-row flex-wrap gap-2 mb-2">
        {TORQUES.map((x) => (
          <Chip key={x} label={x} color={hex} selected={torque === x} onPress={() => set({ torque: torque === x ? null : x }, true)} />
        ))}
      </View>
      <Field label="عزم آخر (اختياري)" value={TORQUES.includes(torque) ? "" : torque} onChangeText={(v) => set({ torque: v || null })} placeholder="مثال: 35 Ncm" />
      {stage === "جراحة" ? <Field label="رقم الدفعة Lot (للتتبّع)" value={val("lot")} onChangeText={(v) => set({ lot: v || null })} /> : null}
      {chair ? null : <Text className="text-xs text-muted">تُحفظ تلقائيًا في الموعد (وفي سجل الزرعات عند الجراحة).</Text>}
    </View>
  );
}
