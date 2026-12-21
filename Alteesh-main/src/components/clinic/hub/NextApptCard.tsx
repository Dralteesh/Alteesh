import { Clr } from "@/design/ui";
import { TYPE_META } from "@/constants/shiftTypes";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { fmtTime, relativeDay } from "@/lib/dates";
import { type Appointment } from "@/types";
import { BBig, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { useClinicBento } from "@/hooks/useBento";

export function NextApptCard({ appt, name }: { appt: Appointment; name: string }) {
  const router = useRouter();
  const bento = useClinicBento();
  if (bento) {
    return (
      <BTile tone="navy" accessibilityLabel={`الموعد القادم ${name}`} onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: appt.patientId } })}>
        <BTileHead tone="navy" icon="chair-clock" label={`القادم • ${relativeDay(appt.date)} • ${fmtTime(appt.startTime)}`} />
        <BBig tone="navy" size={28}>{name}</BBig>
        <BSub tone="navy" numberOfLines={1}>{appt.procedure}</BSub>
      </BTile>
    );
  }
  return (
    <PressableScale
      onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: appt.patientId } })}
      className="rounded-[28px] p-5 mb-4"
      style={{ backgroundColor: TYPE_META.private.hex, overflow: "hidden" }}
    >
      <View style={{ position: "absolute", end: -30, top: -30, width: 150, height: 150, borderRadius: 75, backgroundColor: Clr.surface, opacity: 0.08 }} />
      <Text className="text-xs" style={{ color: TYPE_META.private.onSolid, opacity: 0.8 }}>
        الموعد القادم • {relativeDay(appt.date)}
      </Text>
      <Text w="bold" style={{ fontSize: 24, lineHeight: 34, color: TYPE_META.private.onSolid }} numberOfLines={1}>
        {name}
      </Text>
      <View className="flex-row items-end justify-between mt-3">
        <View className="flex-1">
          <Text w="semi" style={{ color: TYPE_META.private.onSolid, opacity: 0.9 }} numberOfLines={1}>
            {appt.procedure}
          </Text>
          <Text w="bold" style={{ fontSize: 20, color: TYPE_META.private.onSolid, fontVariant: ["tabular-nums"] }}>
            {fmtTime(appt.startTime)}
          </Text>
        </View>
        <View className="w-12 h-12 rounded-full items-center justify-center" style={{ backgroundColor: Clr.surface }}>
          <Ionicons name="arrow-back" size={22} color={TYPE_META.private.hex} />
        </View>
      </View>
    </PressableScale>
  );
}
