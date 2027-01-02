import { useActivePlans } from "@/hooks/clinic/usePlansOn";
import { useMemo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "@/components/ui/Press";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useRole } from "@/hooks/clinic/useRole";
import { suggestApptLinks } from "@/lib/schedule/apptLinks";
import { todayISO } from "@/lib/common/dates";
import { useClinic } from "@/store/clinic/useClinic";

/** تنبيه صغير في «يحتاجون موعدًا»: مواعيد قادمة قد تغطي بنودًا ولم تُربط بعد. يختفي حين لا اقتراحات. */
export function LinkApptsHint() {
  const router = useRouter();
  const canWrite = useRole().can("clinic_appointments", true);
  const appointments = useClinic((s) => s.appointments);
  const plans = useActivePlans();
  const today = todayISO();
  const n = useMemo(() => (canWrite ? suggestApptLinks(appointments, plans, today).length : 0), [canWrite, appointments, plans, today]);
  if (!n) return null;
  return (
    <Pressable onPress={() => router.push("/clinic/link-appts")} accessibilityRole="button" accessibilityLabel={`${n} موعد قادم قد يغطي بنودًا، افتح للمراجعة`}>
      <Card className="mb-3">
        <View className="flex-row items-center">
          <Ionicons name="link-outline" size={20} color={Clr.warnInk} />
          <Text className="text-sm flex-1 mx-2 leading-5">{n} موعد قادم قد يغطي بنودًا ظاهرة هنا. راجع الربط</Text>
          <Ionicons name="chevron-back" size={18} color={Clr.mute2} />
        </View>
      </Card>
    </Pressable>
  );
}
