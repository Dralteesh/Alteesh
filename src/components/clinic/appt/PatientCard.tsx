import { useClinicBento } from "@/hooks/useBento";
import { BAlert, BLabel } from "@/components/bento/kit";
import { B, BS } from "@/design/bento";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "@/components/ui/Card";
import { MedicalAlertBar, WarningLines } from "@/components/clinic/MedicalAlertBar";
import { FieldRow } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { patientFlags, procedureWarnings } from "@/lib/alerts";
import { initial } from "@/lib/format";
import type { Patient } from "@/types";

export function PatientCard({ patient, patientId, tried, procedure, onPick }: { patient: Patient | undefined; patientId: string | undefined; tried: boolean; procedure: string; onPick: () => void }) {
  const bento = useClinicBento();
  if (bento) {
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
  return (
    <Card accent="private">
      <FieldRow label="المريض">
        <Pressable
          onPress={() => onPick()}
          accessibilityRole="button"
          accessibilityLabel={patient ? `المريض: ${patient.name}` : "اختيار المريض"}
          className="flex-row items-center gap-3 bg-slate-50 border border-line rounded-xl px-3.5 py-3"
          style={tried && !patientId ? { borderColor: Clr.bad, borderWidth: 2 } : undefined}
        >
          <View className="w-8 h-8 rounded-full bg-private-soft items-center justify-center">
            <Text w="bold" className="text-private-ink">
              {patient ? initial(patient.name) : "؟"}
            </Text>
          </View>
          <Text className="flex-1" w={patient ? "semi" : "regular"} style={{ color: patient ? Clr.ink : Clr.faint }}>
            {patient?.name ?? "اختر مريضًا"}
          </Text>
          <Ionicons name="chevron-down" size={18} color={Clr.faint} />
        </Pressable>
        {tried && !patientId ? (
          <Text accessibilityRole="alert" className="text-xs text-danger mt-1">
            اختر المريض صاحب الموعد
          </Text>
        ) : null}
      </FieldRow>
      {patient ? <MedicalAlertBar patient={patient} /> : null}
      <WarningLines lines={patient ? procedureWarnings(patientFlags(patient), procedure) : []} />
    </Card>
  );
}
