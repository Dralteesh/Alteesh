import { Pressable } from "@/components/ui/Press";
import { ScrollView, View } from "react-native";
import { Glass } from "@/components/ui/Glass";
import { Text } from "@/components/ui/Text";
import { WeatherGlyph } from "@/components/weather/WeatherGlyph";
import { DS } from "@/design/tokens";
import { kindOf, labelOf, type DayPoint, type Weather } from "@/lib/forecast/weather";
import { fmtMm } from "@/lib/forecast/weatherInsights";
import { W, stat } from "@/components/weather/weatherBits";
import { dayName, skyOf } from "@/components/weather/weatherUtils";

type Props = {
  w: Weather;
  H: number;
  topPad: number;
  botPad: number;
  side: number;
  land: boolean;
  tmr: DayPoint | undefined;
  T: (c: number) => string;
  daysCount: number;
  setDaysCount: (n: number) => void;
  shownDays: DayPoint[];
  weekLo: number;
  weekHi: number;
};

/** الصفحة 3: بطاقة الغد + قائمة الأيام القادمة بشريط المدى الحراري */
export function WeekPage({ w, H, topPad, botPad, side, land, tmr, T, daysCount, setDaysCount, shownDays, weekLo, weekHi }: Props) {
  return (
    <View style={{ height: H, paddingTop: topPad, paddingBottom: botPad, paddingHorizontal: 16 + side, gap: 12, flexDirection: land ? "row" : "column" }}>
      {tmr ? (
        <Glass colors={skyOf(kindOf(tmr.code), true)} style={land ? { padding: 16, flex: 1 } : { padding: 16 }} radius={32}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <WeatherGlyph code={tmr.code} isDay size={92} />
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <Text style={{ fontSize: 14, color: W, opacity: 0.8 }}>غدًا</Text>
              <Text style={{ fontSize: 46, lineHeight: 54, color: W, fontVariant: ["tabular-nums"] }}>
                {T(tmr.max)}
                <Text style={{ fontSize: 22, color: W, opacity: 0.65 }}> / {T(tmr.min)}</Text>
              </Text>
              <Text w="semi" style={{ fontSize: 13, color: W, opacity: 0.8 }}>
                {labelOf(tmr.code, true)}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.18)", marginTop: 12, paddingTop: 12 }}>
            {stat("umbrella-outline", `${Math.round(tmr.pop)}%`, "احتمال المطر")}
            {stat("sunny-outline", String(Math.round(tmr.uv)), "مؤشر UV")}
            {stat("rainy-outline", tmr.precipSum != null ? fmtMm(tmr.precipSum) : "—", "الهطول")}
          </View>
        </Glass>
      ) : null}

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text w="bold" style={{ fontSize: 16, color: W }}>
          الأيام القادمة
        </Text>
        {w.days.length > 7 ? (
          <View style={{ flexDirection: "row", gap: 6 }}>
            {[7, 10, 14].map((n) => (
              <Pressable key={n} onPress={() => setDaysCount(n)} style={{ paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, backgroundColor: daysCount === n ? W : DS.glass }}>
                <Text w="bold" style={{ fontSize: 12, color: daysCount === n ? DS.night : W }}>
                  {n}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      <Glass style={{ flex: 1 }} radius={28}>
        <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
          {shownDays.map((d, i) => {
            const span = Math.max(weekHi - weekLo, 1);
            const left = ((d.min - weekLo) / span) * 100;
            const width = Math.max(((d.max - d.min) / span) * 100, 8);
            return (
              <View key={d.date} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: DS.glassBorder }}>
                <Text w="semi" style={{ width: 54, fontSize: 14, color: W }}>
                  {dayName(d.date, i)}
                </Text>
                <WeatherGlyph code={d.code} isDay size={34} />
                <Text style={{ width: 34, fontSize: 11, color: "#93C5FD", textAlign: "center" }}>{d.pop >= 20 ? `${Math.round(d.pop)}%` : ""}</Text>
                <Text style={{ width: 30, fontSize: 13, color: W, opacity: 0.6, textAlign: "right", direction: "ltr" }}>{T(d.min)}</Text>
                <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.14)", direction: "ltr" }}>
                  <View style={{ position: "absolute", left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, top: 0, bottom: 0, borderRadius: 3, backgroundColor: "#A5B4FC" }} />
                </View>
                <Text w="bold" style={{ width: 30, fontSize: 13, color: W, direction: "ltr" }}>
                  {T(d.max)}
                </Text>
              </View>
            );
          })}
        </ScrollView>
      </Glass>
    </View>
  );
}
