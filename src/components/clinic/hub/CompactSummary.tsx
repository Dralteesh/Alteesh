/** ويندوز: الموعد القادم وأرقام اليوم في سطر واحد (الهاتف يبقى على البطاقات الكبيرة) */
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { fmtTime, relativeDay } from "@/lib/common/dates";
import type { Appointment } from "@/types";

type Props = {
  next?: { appt: Appointment; name: string };
  show: boolean;
  todayCount: number;
  activeCount: number;
  debt?: string;
};

export function CompactSummary({ next, show, todayCount, activeCount, debt }: Props) {
  const router = useRouter();
  const box = { borderRadius: 14, borderWidth: 1, borderColor: Clr.line, backgroundColor: Clr.surface, paddingHorizontal: 14, paddingVertical: 8 } as const;
  const stats = show
    ? [...(todayCount > 0 ? [`مواعيد اليوم: ${todayCount}`] : []), ...(activeCount > 0 ? [`قيد المعالجة: ${activeCount}`] : []), ...(debt ? [`الذمم: ${debt}`] : [])]
    : [];
  if (!next && !stats.length) return null;
  return (
    <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
      {next ? (
        <Pressable style={[box, { flex: 1 }]} onPress={() => router.push({ pathname: "/clinic/patient/[id]", params: { id: next.appt.patientId } })}>
          <Text w="bold" numberOfLines={1} style={{ fontSize: 14, color: Clr.ink }}>
            {`القادم: ${next.name} • ${relativeDay(next.appt.date)} ${fmtTime(next.appt.startTime)} • ${next.appt.procedure}`}
          </Text>
        </Pressable>
      ) : null}
      {stats.map((s) => (
        <View key={s} style={box}>
          <Text w="semi" style={{ fontSize: 14, color: Clr.ink }}>{s}</Text>
        </View>
      ))}
    </View>
  );
}
