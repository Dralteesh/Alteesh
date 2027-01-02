import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { fmtDateShort, toISO } from "@/lib/common/dates";
import { planTimeline, restLabel, type TLState } from "@/lib/treatment/healing";
import { useClinic } from "@/store/clinic/useClinic";
import type { TreatmentPlan } from "@/types";

const META: Record<TLState, { icon: string; color: () => string; label: string }> = {
  done: { icon: "checkmark-circle", color: () => Clr.good, label: "أُنجز" },
  booked: { icon: "calendar", color: () => Clr.accent, label: "محجوز" },
  healing: { icon: "hourglass-outline", color: () => Clr.warnInk, label: "فترة شفاء حتى" },
  late: { icon: "alert-circle", color: () => Clr.bad, label: "متأخر منذ" },
  ready: { icon: "ellipse-outline", color: () => Clr.mute, label: "جاهز" },
};

/** المرحلة 4: خط زمني لجلسات الخطة بترتيبها: المنجز والمحجوز وفترات الشفاء بين البنود وأقرب موعد تالٍ. عرض فقط */
export function PlanTimeline({ plan }: { plan: TreatmentPlan }) {
  const sessions = useClinic((s) => s.sessions);
  const appointments = useClinic((s) => s.appointments);
  const today = toISO(new Date());
  const tl = planTimeline(plan, sessions, appointments, today);

  return (
    <View className="mb-2">
      {tl.next ? (
        <Text className="text-xs mb-2" style={{ color: tl.next.healing ? Clr.warnInk : Clr.mute }}>
          أقرب موعد تالٍ: {tl.next.date === today ? "اليوم" : fmtDateShort(tl.next.date)} • {tl.next.procedure}
          {tl.next.healing ? " (بعد الشفاء)" : ""}
        </Text>
      ) : null}
      {tl.rows.map((r, i) => {
        const m = META[r.state];
        const last = i === tl.rows.length - 1;
        return (
          <View key={r.id}>
            <View className="flex-row items-start gap-3">
              <View style={{ width: 22, alignItems: "center" }}>
                <Ionicons name={m.icon as never} size={20} color={m.color()} />
              </View>
              <View className="flex-1 pb-1">
                <Text w="semi" className="text-sm" style={{ opacity: r.state === "done" ? 0.7 : 1 }}>
                  {r.index + 1}. {r.procedure}
                  {r.teeth.length ? ` • سن ${r.teeth.join("،")}` : ""}
                </Text>
                <Text className="text-xs" style={{ color: m.color() }}>
                  {m.label}
                  {r.date && r.state !== "ready" ? ` ${fmtDateShort(r.date)}` : ""}
                  {r.state === "healing" && r.daysLeft ? ` (باقي ${r.daysLeft} يومًا)` : ""}
                </Text>
              </View>
            </View>
            {!last ? (
              <View className="flex-row items-stretch gap-3">
                <View style={{ width: 22, alignItems: "center" }}>
                  <View style={{ width: 2, flex: 1, minHeight: r.rest ? 26 : 12, backgroundColor: r.rest ? Clr.warnInk : Clr.line2, opacity: r.rest ? 0.6 : 1 }} />
                </View>
                {r.rest ? <Text className="text-[11px] self-center" style={{ color: Clr.warnInk }}>راحة {restLabel(r.rest)}</Text> : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
