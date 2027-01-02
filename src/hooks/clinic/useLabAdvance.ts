// نقل طلب المخبر إلى مرحلته التالية: يسجّل تاريخ التركيب، ويقترح حجز موعد التركيب فور وصول القطعة (و4).
import { useCallback } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { todayISO } from "@/lib/common/dates";
import { labFitParams } from "@/lib/treatment/labLink";
import { suggestsFitting } from "@/lib/patients/patientType";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import type { LabOrder, LabStatus } from "@/types/extras";

export function useLabAdvance(): (o: LabOrder, next: LabStatus) => void {
  const router = useRouter();
  const updateLab = useExtras((s) => s.updateLab);
  const appointments = useClinic((s) => s.appointments);
  return useCallback(
    (o, next) => {
      if (o.status === next) return;
      const today = todayISO();
      updateLab(o.id, next === "fitted" ? { status: next, fittedOn: o.fittedOn ?? today } : { status: next });
      if (!suggestsFitting(o, next, appointments, today)) return;
      Alert.alert("وصل العمل", `«${o.work}»${o.tooth ? ` (سن ${o.tooth})` : ""} وصل من المخبر. هل تحجز موعد التركيب الآن؟`, [
        { text: "لاحقًا", style: "cancel" },
        {
          text: "احجز التركيب",
          onPress: () =>
            router.push({
              pathname: "/clinic/appointment-form",
              params: {
                patientId: o.patientId,
                procedure: "تاج / جسر - تركيب",
                // هـ2: السنّ وبند الخطة المرتبط بالطلب (أو البند المطابق بالسنّ) ليُربط الموعد به
                ...labFitParams(o, useClinic.getState().plans),
                extra: JSON.stringify({ crowns: { stage: "تركيب", labOrderId: o.id } }),
              },
            } as never),
        },
      ]);
    },
    [updateLab, appointments, router],
  );
}
