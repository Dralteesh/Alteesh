import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { Text } from "@/components/ui/Text";
import { COOP_LEVELS, coopHint, setCoop } from "@/lib/dental/pedoCare";
import { PATIENT_TYPES } from "@/lib/patients/patientType";
import { useClinic } from "@/store/clinic/useClinic";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import type { Appointment } from "@/types";

/** تعاون الطفل (1–4): يُحفظ فور الاختيار في إعدادات الموعد، ويظهر مختارًا في ورقة «إنهاء الزيارة». تلميح آخر تعاون يهيّئ الجلسة */
export function LiveCoopCard({ appt }: { appt: Appointment }) {
  const chair = useUiPrefs((s) => s.chairMode);
  const appointments = useClinic((s) => s.appointments);
  const update = useClinic((s) => s.updateAppointment);
  const cur = appt.extra?.pedo?.coop;
  const hint = coopHint(appointments.filter((a) => a.id !== appt.id), appt.patientId);
  return (
    <View>
      <Text w="semi" className="text-sm mb-1">تعاون الطفل اليوم</Text>
      <View className="flex-row flex-wrap gap-2">
        {COOP_LEVELS.map((c) => (
          <Chip key={c.v} label={`${c.v} • ${c.label}`} selected={cur === c.v} color={PATIENT_TYPES.pedo.hex} onPress={() => update(appt.id, { extra: setCoop(appt.extra, cur === c.v ? undefined : c.v) })} />
        ))}
      </View>
      {hint && !chair ? <Text className="text-xs text-muted mt-1">{hint}</Text> : null}
    </View>
  );
}
