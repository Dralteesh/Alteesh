import { useMemo } from "react";
import { View } from "react-native";
import { LiveFillRow } from "@/components/clinic/live/LiveFillRow";
import { useExtraDraft, type LiveFlushReg } from "@/components/clinic/live/useExtraDraft";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { fillFromLast, nextWireAfter } from "@/lib/visit/liveExtra";
import { WIRE_SEQUENCE } from "@/lib/dental/orthoCare";
import { PATIENT_TYPES } from "@/lib/patients/patientType";
import { ORTHO_WORKS, remembered } from "@/lib/patients/typeVisit";
import { useClinic } from "@/store/clinic/useClinic";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import type { Appointment } from "@/types";

/**
 * بطاقة التقويم: العمل والسلك والمطاطات وفترة الزيارة القادمة داخل الجلسة، تُحفظ في `extra.ortho`.
 * «املأ من آخر جلسة» للحقول الفارغة، وزر «السلك التالي» من تسلسل الأسلاك بعد آخر سلك استُعمل.
 * القراءة من آخر زيارة تستثني موعد اليوم نفسه كي لا يحجب ما قبله.
 */
export function LiveOrthoCard({ appt, reg }: { appt: Appointment; reg: LiveFlushReg }) {
  const chair = useUiPrefs((s) => s.chairMode);
  const appointments = useClinic((s) => s.appointments);
  const hex = PATIENT_TYPES.ortho.hex;
  const { val, set, shown } = useExtraDraft(appt, "ortho", reg);
  const mem = useMemo(() => remembered(appointments.filter((a) => a.id !== appt.id), "ortho", appt.patientId), [appointments, appt.id, appt.patientId]);
  const fill = fillFromLast("ortho", shown, mem);
  const work = val("work");
  const wire = val("wire");
  const next = nextWireAfter(mem.wire, wire);
  const weeks = Number(val("nextWeeks")) || undefined;

  return (
    <View>
      <Text w="semi" className="text-sm mb-1">التقويم</Text>
      <View className="flex-row flex-wrap gap-2 mb-2">
        {ORTHO_WORKS.map((x) => (
          <Chip key={x} label={x} color={hex} selected={work === x} onPress={() => set({ work: work === x ? null : x }, true)} />
        ))}
      </View>
      <LiveFillRow items={fill} hex={hex} onFill={(p) => set(p, true)} />
      <Field label="السلك" value={wire} onChangeText={(v) => set({ wire: v || null })} placeholder="مثال: .016 NiTi" />
      <View className="flex-row flex-wrap gap-2 mb-2">
        {next ? <Chip label={`السلك التالي: ${next}`} icon="arrow-forward" color={hex} onPress={() => set({ wire: next }, true)} /> : null}
        {WIRE_SEQUENCE.map((w) => (
          <Chip key={w} label={w} color={hex} selected={wire === w} onPress={() => set({ wire: wire === w ? null : w }, true)} />
        ))}
      </View>
      <Field label="المطاطات" value={val("elastics")} onChangeText={(v) => set({ elastics: v || null })} placeholder="مثال: صنف II يمين" />
      <Text w="semi" className="text-sm mb-1">الزيارة القادمة بعد</Text>
      <View className="flex-row gap-2">
        {[4, 5, 6].map((w) => (
          <Chip key={w} label={`${w} أسابيع`} color={hex} selected={weeks === w} onPress={() => set({ nextWeeks: weeks === w ? null : w }, true)} />
        ))}
      </View>
      {chair ? null : <Text className="text-xs text-muted mt-1">تُحفظ تلقائيًا في الموعد وتظهر كـ«آخر سلك/مطاطات» في الزيارة التالية.</Text>}
    </View>
  );
}
