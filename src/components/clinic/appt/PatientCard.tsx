import { BAlert, BLabel } from "@/components/bento/kit";
import { B, BS } from "@/design/bento";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MedicalAlertBar, WarningLines } from "@/components/clinic/patient/MedicalAlertBar";
import { Text } from "@/components/ui/Text";
import { patientFlags, procedureWarnings } from "@/lib/patients/alerts";
import { initial } from "@/lib/common/format";
import type { Patient } from "@/types";

export function PatientCard({ patient, patientId, tried, procedure, onPick }: { patient: Patient | undefined; patientId: string | undefined; tried: boolean; procedure: string; onPick: () => void }) {
  const bad = tried && !patientId;
return (
      <View style={{ gap: 8 }}>
        <View>
          <BLabel>المريض</BLabel>
          <Pressable
            onPress={() => onPick()}
            accessibilityRole="button"
            accessibilityLabel={patient ? `المريض: ${patient.name}` : "اختيار المريض"}
            style={{ minHeight: BS.field, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: B.page, borderWidth: bad ? 2 : 1, borderColor: bad ? B.badInk : B.line, borderRadius: BS.r.field, paddingHorizontal: 14 }}
          >
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: B.blue, alignItems: "center", justifyContent: "center" }}>
              <Text w="bold" style={{ color: B.ink }}>
                {patient ? initial(patient.name) : "؟"}
              </Text>
            </View>
            <Text numberOfLines={1} w={patient ? "semi" : "regular"} style={{ flex: 1, color: patient ? B.ink : B.muted }}>
              {patient?.name ?? "اختر مريضًا"}
            </Text>
            <Ionicons name="chevron-down" size={18} color={B.muted} />
          </Pressable>
          {bad ? (
            <View style={{ marginTop: 6 }}>
              <BAlert tone="bad" text="اختر المريض صاحب الموعد" />
            </View>
          ) : null}
        </View>
        {patient ? <MedicalAlertBar patient={patient} /> : null}
        <WarningLines lines={patient ? procedureWarnings(patientFlags(patient), procedure) : []} />
      </View>
    );
}
