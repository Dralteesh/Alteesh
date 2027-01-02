import { useActivePlans } from "@/hooks/clinic/usePlansOn";
import { useMemo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { B, BS } from "@/design/bento";
import { toISO } from "@/lib/common/dates";
import { openItems, scheduledItemIds } from "@/lib/treatment/clinicLink";
import { nextStep } from "@/lib/patients/nextStep";
import { activeTypes } from "@/lib/patients/patientType";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import type { Patient } from "@/types";

/**
 * «الخطوة التالية»: زر واحد أعلى ملف المريض يقترح أهم إجراء يلزم الآن (انظر `lib/patients/nextStep.ts`).
 * لا ينشئ شيئًا: يفتح نموذج الموعد معبّأً أو الشاشة المناسبة. لا يظهر إن لم يلزم شيء.
 * `onBookPlan` هو نفسه حجز بنود الخطة المستعمل في الملخص.
 */
export function NextStepBar({ patient, onBookPlan }: { patient: Patient; onBookPlan: () => void }) {
  const router = useRouter();
  const plans = useActivePlans();
  const sessions = useClinic((s) => s.sessions);
  const appointments = useClinic((s) => s.appointments);
  const labOrders = useExtras((s) => s.labOrders);
  const orthoCases = useExtras((s) => s.orthoCases);
  const today = toISO(new Date());

  const step = useMemo(() => {
    const types = activeTypes({ patient, plans, sessions, appointments, labOrders, orthoCases });
    const open = openItems(plans, patient.id);
    const sched = scheduledItemIds(appointments, today);
    return nextStep({
      patientId: patient.id,
      types,
      sessions,
      appointments,
      labOrders,
      orthoCase: orthoCases.find((o) => o.patientId === patient.id),
      plans: plans.filter((p) => p.patientId === patient.id),
      openPlanItems: open.length,
      openPlanItemsScheduled: open.filter((x) => sched.has(x.item.id)).length,
      today,
    });
  }, [patient, plans, sessions, appointments, labOrders, orthoCases, today]);

  if (!step) return null;

  const go = () => {
    const a = step.action;
    if (a.kind === "plan") return onBookPlan();
    if (a.kind === "route") return router.push({ pathname: a.pathname as never, params: { patientId: patient.id } });
    router.push({ pathname: "/clinic/appointment-form", params: { patientId: patient.id, ...(a.procedure ? { procedure: a.procedure } : {}), ...(a.date ? { date: a.date } : {}), ...(a.teeth ? { teeth: a.teeth } : {}), ...(a.planItemIds ? { planItemIds: a.planItemIds } : {}) } } as never);
  };

  return (
    <Pressable
      onPress={go}
      accessibilityRole="button"
      accessibilityLabel={`الخطوة التالية: ${step.label}. ${step.hint}`}
      className="flex-row items-center gap-3 px-4 py-3 mt-3"
      style={{ backgroundColor: B.navy, minHeight: 56, borderRadius: BS.r.tile }}
    >
      <Ionicons name={step.icon as never} size={22} color={"#FFFFFF"} />
      <View className="flex-1">
        <Text className="text-xs" style={{ color: "#FFFFFF", opacity: 0.75 }}>
          الخطوة التالية
        </Text>
        <Text w="bold" style={{ color: "#FFFFFF" }}>
          {step.label}
        </Text>
        <Text className="text-xs" style={{ color: "#FFFFFF", opacity: 0.85 }} numberOfLines={1}>
          {step.hint}
        </Text>
      </View>
      <Ionicons name="chevron-back" size={20} color={"#FFFFFF"} />
    </Pressable>
  );
}
