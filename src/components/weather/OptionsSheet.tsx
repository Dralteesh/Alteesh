import { ClrLight as Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import type { Units } from "@/lib/forecast/weatherInsights";

type Props = {
  visible: boolean;
  onClose: () => void;
  units: Units;
  setUnits: (u: Partial<Units>) => void;
  rainAlert: boolean;
  severeAlert: boolean;
  setAlerts: (a: { rain?: boolean; severe?: boolean }) => void;
};

/** نافذة الوحدات (حرارة/رياح/وقت) وتنبيهات المطر والطقس الخطير */
export function OptionsSheet({ visible, onClose, units, setUnits, rainAlert, severeAlert, setAlerts }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title="الوحدات والتنبيهات">
      {(
        [
          { title: "الحرارة", opts: [["c", "°م مئوية"], ["f", "°ف فهرنهايت"]], cur: units.temp, set: (v: string) => setUnits({ temp: v as "c" | "f" }) },
          { title: "الرياح والمسافة", opts: [["kmh", "كم/س"], ["mph", "ميل/س"], ["ms", "م/ث"]], cur: units.wind, set: (v: string) => setUnits({ wind: v as "kmh" | "mph" | "ms" }) },
          { title: "الوقت", opts: [["12", "12 ساعة"], ["24", "24 ساعة"]], cur: units.clock24 ? "24" : "12", set: (v: string) => setUnits({ clock24: v === "24" }) },
        ] as { title: string; opts: string[][]; cur: string; set: (v: string) => void }[]
      ).map((g) => (
        <View key={g.title} style={{ marginBottom: 14 }}>
          <Text w="bold" className="text-sm mb-2">
            {g.title}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {g.opts.map(([k, label]) => (
              <Pressable key={k} onPress={() => g.set(k)} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: Clr.line, backgroundColor: g.cur === k ? Clr.navy : Clr.surface }}>
                <Text w="semi" style={{ color: g.cur === k ? Clr.white : Clr.ink }}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      <Text w="bold" className="text-sm mb-2">
        التنبيهات (لمدينتك الأولى)
      </Text>
      {[
        { label: "تنبيه «مطر بعد X دقيقة»", on: rainAlert, set: (v: boolean) => setAlerts({ rain: v }) },
        { label: "تنبيه الطقس الخطير (عواصف، حرارة، رياح…)", on: severeAlert, set: (v: boolean) => setAlerts({ severe: v }) },
      ].map((r) => (
        <Pressable key={r.label} onPress={() => r.set(!r.on)} className="flex-row items-center gap-3 py-3 border-b border-line">
          <Ionicons name={r.on ? "checkbox" : "square-outline"} size={22} color={Clr.accent} />
          <Text w="semi" className="flex-1">
            {r.label}
          </Text>
        </Pressable>
      ))}
      <Text className="text-xs text-muted mt-3">تُحسب التنبيهات عند فتح التطبيق وتحديث الطقس، فافتحه صباحًا على الأقل.</Text>
    </Sheet>
  );
}
