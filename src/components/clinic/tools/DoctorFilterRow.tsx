import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { TYPE_META } from "@/constants/shiftTypes";
import { useDoctors } from "@/hooks/clinic/useDoctors";
import { NO_DOCTOR, type DoctorFilter } from "@/lib/patients/doctors";

type Props = { value: DoctorFilter; onChange: (f: DoctorFilter) => void };

/** فلتر قائمة المرضى حسب الطبيب المسؤول. يختفي في العيادة ذات الطبيب الواحد */
export function DoctorFilterRow({ value, onChange }: Props) {
  const doctors = useDoctors();
  if (doctors.length < 2) return null;
  const c = TYPE_META.private.hex;
  return (
    <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
      <Chip label="كل الأطباء" selected={value === "all"} color={c} onPress={() => onChange("all")} />
      {doctors.map((d) => (
        <Chip key={d.uid} label={d.name} selected={value === d.uid} color={c} onPress={() => onChange(value === d.uid ? "all" : d.uid)} />
      ))}
      <Chip label="بلا طبيب" selected={value === NO_DOCTOR} color={c} onPress={() => onChange(value === NO_DOCTOR ? "all" : NO_DOCTOR)} />
    </View>
  );
}
