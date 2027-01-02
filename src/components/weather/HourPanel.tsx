import { Pressable } from "@/components/ui/Press";
import { ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Glass } from "@/components/ui/Glass";
import { Text } from "@/components/ui/Text";
import { WeatherGlyph } from "@/components/weather/WeatherGlyph";
import { DS } from "@/design/tokens";
import { timeOf, type HourPoint, type Weather } from "@/lib/forecast/weather";
import { W, } from "@/components/weather/weatherBits";
import { isDayAt } from "@/components/weather/weatherUtils";

export type HourTab = "today" | "tomorrow";

type Props = {
  w: Weather;
  tab: HourTab;
  pickTab: (t: HourTab) => void;
  goPage: (p: number) => void;
  hourList: { h: HourPoint; i: number }[];
  sel: number;
  setSel: (i: number) => void;
  T: (c: number) => string;
};

/** لوحة الساعات: تبويب اليوم/غدًا وشريط أفقي للساعات (ويؤدي «7 أيام» إلى صفحة الأسبوع) */
export function HourPanel({ w, tab, pickTab, goPage, hourList, sel, setSel, T }: Props) {
  return (
    <Glass style={{ padding: 12, gap: 10 }} radius={28}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {(
          [
            { k: "today", label: "اليوم" },
            { k: "tomorrow", label: "غدًا" },
          ] as const
        ).map((t) => (
          <Pressable key={t.k} onPress={() => pickTab(t.k)} style={{ paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, backgroundColor: tab === t.k ? W : "transparent" }}>
            <Text w={tab === t.k ? "bold" : "semi"} style={{ fontSize: 13, color: tab === t.k ? DS.night : W, opacity: tab === t.k ? 1 : 0.75 }}>
              {t.label}
            </Text>
          </Pressable>
        ))}
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => goPage(2)} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Text w="semi" style={{ fontSize: 12.5, color: W, opacity: 0.75 }}>
            7 أيام
          </Text>
          <Ionicons name="chevron-down" size={14} color={W} style={{ opacity: 0.75 }} />
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {hourList.length === 0 ? (
          <Text style={{ color: W, opacity: 0.6, paddingVertical: 20 }}>لا بيانات لهذا اليوم</Text>
        ) : (
          hourList.map(({ h, i }) => {
            const on = i === sel;
            const hrDay = isDayAt(h.time, w.days, true);
            return (
              <Pressable
                key={h.time}
                onPress={() => setSel(i)}
                style={{ width: 64, paddingVertical: 10, borderRadius: 22, alignItems: "center", gap: 3, backgroundColor: on ? W : DS.glass, borderWidth: on ? 0 : 1, borderColor: DS.glassBorder }}
              >
                <Text style={{ fontSize: 11, color: on ? DS.night : W, opacity: on ? 0.8 : 0.7 }}>{i === 0 ? "الآن" : timeOf(h.time)}</Text>
                <WeatherGlyph code={h.code} isDay={hrDay} size={34} />
                <Text w="bold" style={{ fontSize: 15, color: on ? DS.night : W }}>
                  {T(h.temp)}
                </Text>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </Glass>
  );
}
