import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { fmtDateShort, todayISO } from "@/lib/dates";
import { nextAllowedDate, restLabel } from "@/lib/healing";
import { itemTeeth } from "@/lib/clinicLink";
import { useClinic } from "@/store/useClinic";
import type { TreatmentPlan } from "@/types";

/** خط زمني لجلسات الخطة: كل بند بتاريخه (المنجز) أو أقرب موعد (المنتظر)، وبينها فترات الشفاء */
export function PlanTimeline({ plan }: { plan: TreatmentPlan }) {
  const sessions = useClinic((s) => s.sessions);
  const green = TYPE_META.private.hex;
  const today = todayISO();
  const doneDate = (id?: string) => (id ? sessions.find((s) => s.id === id)?.date : undefined);
  if (!plan.items.some((i) => i.rest)) return null;

  return (
    <View className="rounded-xl bg-slate-50 border border-line p-3 mb-2">
      <Text w="semi" className="text-sm mb-2">الخط الزمني</Text>
      {plan.items.map((it, n) => {
        const d = it.done ? doneDate(it.sessionId) : undefined;
        const prev = n > 0 ? plan.items[n - 1] : undefined;
        const prevDone = prev?.done ? doneDate(prev.sessionId) : undefined;
        // أقرب موعد لهذا البند: dueOn، أو (إنجاز السابق + راحته)
        const earliest = it.done ? undefined : it.dueOn ?? (prev && prevDone ? nextAllowedDate(prev, prevDone) ?? undefined : undefined);
        const teeth = itemTeeth(it);
        const ready = !!earliest && earliest <= today;
        return (
          <View key={it.id}>
            {prev?.rest ? (
              <View className="flex-row items-center gap-2 ms-2 py-1">
                <View style={{ width: 2, height: 18, backgroundColor: Clr.faint }} />
                <Ionicons name="hourglass-outline" size={13} color={Clr.mute} />
                <Text className="text-xs text-muted">راحة {restLabel(prev.rest)}</Text>
              </View>
            ) : null}
            <View className="flex-row items-center gap-2">
              <Ionicons name={it.done ? "checkmark-circle" : "ellipse-outline"} size={18} color={it.done ? green : Clr.faint} />
              <Text className="text-sm flex-1" style={{ opacity: it.done ? 0.7 : 1 }}>
                {n + 1}. {it.procedure}{teeth.length ? ` • سن ${teeth.join("،")}` : ""}
              </Text>
              <Text w="semi" className="text-xs" style={{ color: it.done ? Clr.mute : ready ? Clr.good : Clr.warnInk }}>
                {it.done ? (d ? fmtDateShort(d) : "منجز") : earliest ? `${ready ? "جاهز" : "أقرب موعد"} ${fmtDateShort(earliest)}` : "بلا تاريخ"}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
