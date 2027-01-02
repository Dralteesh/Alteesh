import { View } from "react-native";
import { Chip } from "@/components/ui/Chip";
import { FieldRow } from "@/components/ui/Field";
import { TYPE_META } from "@/constants/shiftTypes";
import { useDoctors } from "@/hooks/clinic/useDoctors";

type Props = { id?: string; onChange: (id?: string, name?: string) => void };

/** اختيار الطبيب المسؤول في نموذج المريض. يظهر فقط حين يكون في العيادة أكثر من طبيب */
export function DoctorPicker({ id, onChange }: Props) {
  const doctors = useDoctors();
  if (doctors.length < 2) return null;
  return (
    <FieldRow label="الطبيب المسؤول">
      <View className="flex-row flex-wrap gap-2">
        {doctors.map((d) => (
          <Chip key={d.uid} label={d.name} selected={id === d.uid} color={TYPE_META.private.hex} onPress={() => (id === d.uid ? onChange() : onChange(d.uid, d.name))} />
        ))}
      </View>
    </FieldRow>
  );
}
