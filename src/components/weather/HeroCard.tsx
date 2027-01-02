import { View } from "react-native";
import { Glass } from "@/components/ui/Glass";
import { Text } from "@/components/ui/Text";
import { WeatherGlyph } from "@/components/weather/WeatherGlyph";
import { labelOf, timeOf, type DayPoint, type HourPoint, type Weather } from "@/lib/forecast/weather";
import { fmtWind, type Units } from "@/lib/forecast/weatherInsights";
import { W, stat } from "@/components/weather/weatherBits";

type Props = {
  w: Weather;
  sky: [string, string];
  land: boolean;
  H: number;
  code: number;
  isDay: boolean;
  temp: number;
  T: (c: number) => string;
  showNow: boolean;
  /** الساعة المختارة (تُستعمل فقط حين لا نعرض «الآن») */
  pick: HourPoint;
  todayKey: string;
  today: DayPoint | undefined;
  units: Units;
  pop: number;
};

/** بطاقة البطل: الأيقونة والحرارة والحالة وإحصاءات الرياح والرطوبة والمطر */
export function HeroCard({ w, sky, land, H, code, isDay, temp, T, showNow, pick, todayKey, today, units, pop }: Props) {
  return (
    <Glass colors={sky} style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 16, justifyContent: "space-between" }} radius={34}>
      <View style={{ alignItems: "center" }}>
        <WeatherGlyph code={code} isDay={isDay} size={land ? 72 : H < 700 ? 130 : 168} />
        <Text style={{ fontSize: land ? 54 : H < 700 ? 84 : 104, lineHeight: land ? 60 : H < 700 ? 92 : 112, color: W, fontVariant: ["tabular-nums"], marginTop: -4 }}>{T(temp)}</Text>
        <Text w="bold" style={{ fontSize: 22, color: W }}>
          {labelOf(code, isDay)}
        </Text>
        <Text style={{ fontSize: 12.5, color: W, opacity: 0.75, marginTop: 2 }}>
          {showNow ? `يُحسّ كـ ${T(w.now.feels)}` : `${pick.time.slice(0, 10) === todayKey ? "اليوم" : "غدًا"} · الساعة ${timeOf(pick.time)}`}
          {today ? ` · العظمى ${T(today.max)} · الصغرى ${T(today.min)}` : ""}
        </Text>
      </View>
      <View style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.18)", paddingTop: 12 }}>
        {stat("flag-outline", fmtWind(w.now.wind, units), "الرياح")}
        {stat("water-outline", `${Math.round(w.now.humidity)}%`, "الرطوبة")}
        {stat("umbrella-outline", `${Math.round(pop)}%`, "احتمال المطر")}
      </View>
    </Glass>
  );
}
