import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { PATIENT_TYPES, type PatientTypeKey } from "@/lib/patients/patientType";

/**
 * شارة نوع الزيارة في «اليوم» (أ6). افتراضيًا (بلا ألوان الأنواع): شارة هادئة بلون النص المحايد.
 * مع تفعيل «ألوان أنواع المرضى» (أ9): بلون النوع من `PATIENT_TYPES`.
 * `fg`: لون النص المحايد حين تكون الخلفية ملوّنة (بطاقات bento).
 */
export function TypeBadge({ type, color, fg }: { type: PatientTypeKey; color?: string; fg?: string }) {
  const ink = color ?? fg ?? Clr.mute;
  return (
    <View
      style={{
        alignSelf: "flex-start",
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 2,
        backgroundColor: color ? color + "22" : "transparent",
        borderWidth: 1,
        borderColor: color ?? (fg ? fg : Clr.line),
        opacity: color ? 1 : 0.85,
      }}
    >
      <Text w="semi" style={{ fontSize: 12, color: ink }}>
        {PATIENT_TYPES[type].label}
      </Text>
    </View>
  );
}
