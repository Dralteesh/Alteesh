import { useMemo } from "react";
import { useLocalSearchParams } from "expo-router";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { VisitDayContent } from "@/components/clinic/visit/VisitDayCard";
import { withAccess } from "@/hooks/clinic/useRole";
import { fmtDateShort } from "@/lib/common/dates";
import { visitRefById } from "@/lib/visit/visitLink";
import { useClinic } from "@/store/clinic/useClinic";

/** ز1: «الزيارة» كاملة (عرض فقط): كل ما سُجّل فيها، وكل سطر يفتح مصدره. تُفتح من بطاقات الوصفة والصورة والدفعة */
function VisitScreen() {
  const { patientId, visitId, apptId } = useLocalSearchParams<{ patientId: string; visitId?: string; apptId?: string }>();
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const sessions = useClinic((s) => s.sessions);
  const appointments = useClinic((s) => s.appointments);
  const ref = useMemo(() => (patientId ? visitRefById(patientId, { apptId, visitId }, sessions, appointments) : undefined), [patientId, apptId, visitId, sessions, appointments]);
  return (
    <Screen title="الزيارة" back>
      {patient && ref ? (
        <Card>
          <Text w="bold">{patient.name}</Text>
          <Text className="text-xs text-muted mb-2">{fmtDateShort(ref.date)}</Text>
          <VisitDayContent vref={ref} />
        </Card>
      ) : (
        <Text className="text-muted">لم تعد هذه الزيارة موجودة.</Text>
      )}
    </Screen>
  );
}

export default withAccess(VisitScreen, "clinic_sessions");
