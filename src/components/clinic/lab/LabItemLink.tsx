import { useRouter } from "expo-router";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useRole } from "@/hooks/clinic/useRole";
import { useClinic } from "@/store/clinic/useClinic";
import type { LabOrder } from "@/types/extras";

/** «بند الخطة» على طلب المخبر: يفتح خطة المريض والبند المربوط مميَّزًا. لا يظهر لطلب غير مربوط */
export function LabItemLink({ order }: { order: LabOrder }) {
  const router = useRouter();
  const allowed = useRole().can("clinic_treatment_plans");
  const item = useClinic((s) => s.plans.filter((p) => p.patientId === order.patientId).flatMap((p) => p.items).find((i) => i.id === order.planItemId));
  if (!allowed || !item) return null;
  return (
    <Pressable
      hitSlop={8}
      accessibilityRole="link"
      onPress={() => router.push({ pathname: "/clinic/plan", params: { patientId: order.patientId, itemId: item.id } } as never)}
      style={{ alignSelf: "flex-start" }}
    >
      <Text w="semi" numberOfLines={1} style={{ fontSize: 14, color: Clr.accent, textDecorationLine: "underline" }}>
        {`بند الخطة: ${item.procedure} ‹`}
      </Text>
    </Pressable>
  );
}
