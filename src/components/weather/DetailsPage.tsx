import { CharacterWeather } from "@/components/brand/CharacterWeather";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";
import { Pressable } from "@/components/ui/Press";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { HourlyChart } from "@/components/weather/HourlyChart";
import { Glass } from "@/components/ui/Glass";
import { Text } from "@/components/ui/Text";
import { DS } from "@/design/tokens";
import type { City, DayPoint, HourPoint, Weather } from "@/lib/forecast/weather";
import { timeOf } from "@/lib/forecast/weather";
import { aqiBreakdown, aqiInfo, buildAdvice, compass, dayBrief, fmtClock, fmtDist, fmtMm, fmtWind, moonPhase, weatherGear, type Units } from "@/lib/forecast/weatherInsights";
import type { HourTab } from "@/components/weather/HourPanel";
import { W, tile } from "@/components/weather/weatherBits";
import { TempDial } from "@/components/weather/TempDial";
import { DARK } from "@/components/weather/weatherUtils";

type Props = {
  w: Weather;
  city: City;
  H: number;
  topPad: number;
  botPad: number;
  T: (c: number) => string;
  today: DayPoint | undefined;
  units: Units;
  hours: HourPoint[];
  sel: number;
  setSel: (i: number) => void;
  setTab: (t: HourTab) => void;
  refresh: (force?: boolean) => Promise<void>;
  loading: boolean;
  error: string | null;
  moon: ReturnType<typeof moonPhase>;
  gear: ReturnType<typeof weatherGear>;
  advice: ReturnType<typeof buildAdvice>;
};

/** الصفحة 4: عدّاد الحرارة، بلاطات التفاصيل، طقس اليوم في دقيقة، منحنى الساعات، جودة الهواء، الاختصارات */
export function DetailsPage({ w, city, H, topPad, botPad, T, today, units, hours, sel, setSel, setTab, refresh, loading, error, moon, gear, advice }: Props) {
  const router = useRouter();
  return (
    <View style={{ height: H, paddingTop: topPad, paddingBottom: botPad }}>
      <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, gap: 14 }}>
        <Glass colors={["#6D5BF0", "#3A2E9E"]} style={{ paddingVertical: 18, paddingHorizontal: 12, alignItems: "center", gap: 12 }} radius={34}>
          <Text w="bold" style={{ fontSize: 18, color: W }}>
            الحرارة · {city.name}
          </Text>
          <TempDial temp={T(w.now.temp)} cur={w.now.temp} lo={today?.min ?? w.now.temp - 5} hi={today?.max ?? w.now.temp + 5} label="الآن" sub={`يُحسّ كـ ${T(w.now.feels)}`} />
          <View style={{ flexDirection: "row", gap: 28 }}>
            <Text style={{ fontSize: 12.5, color: W, opacity: 0.8 }}>الصغرى {today ? T(today.min) : "—"}</Text>
            <Text style={{ fontSize: 12.5, color: W, opacity: 0.8 }}>العظمى {today ? T(today.max) : "—"}</Text>
          </View>
          <Pressable onPress={() => refresh(true)} style={{ alignSelf: "stretch", backgroundColor: "#FFF8EE", borderRadius: 22, paddingVertical: 12, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}>
            {loading ? <ActivityIndicator size="small" color={DS.night} /> : <Ionicons name="refresh" size={18} color={DS.night} />}
            <Text w="bold" style={{ color: DS.night, fontSize: 15 }}>
              تحديث الطقس
            </Text>
          </Pressable>
        </Glass>

        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }}>
          {tile("sunny-outline", "شروق الشمس", today?.sunrise ? fmtClock(timeOf(today.sunrise), units) : "—")}
          {tile("moon-outline", "غروب الشمس", today?.sunset ? fmtClock(timeOf(today.sunset), units) : "—")}
          {tile("sunny", "مؤشر UV", today ? String(Math.round(today.uv)) : "—")}
          {tile("speedometer-outline", "الضغط", `${Math.round(w.now.pressure)} hPa`)}
          {tile("compass-outline", "اتجاه الرياح", w.now.windDir != null ? compass(w.now.windDir) : "—")}
          {tile("thunderstorm-outline", "هبّات الرياح", w.now.gust != null ? fmtWind(w.now.gust, units) : "—")}
          {tile("eye-outline", "الرؤية", w.now.vis != null ? fmtDist(w.now.vis, units) : "—")}
          {tile("thermometer-outline", "نقطة الندى", w.now.dew != null ? T(w.now.dew) : "—")}
          {tile("rainy-outline", "هطول اليوم", today?.precipSum != null ? fmtMm(today.precipSum) : "—")}
          {tile(moon.icon, "القمر", `${moon.label} · ${Math.round(moon.illum * 100)}%`)}
        </View>

        {/* طقس اليوم في دقيقة */}
        <Glass style={{ padding: 16, gap: 10 }}>
          <Text w="bold" style={{ fontSize: 15, color: W }}>
            طقس اليوم في دقيقة
          </Text>
          <Text style={{ fontSize: 13.5, lineHeight: 23, color: W, opacity: 0.88 }}>{dayBrief(w, city.name, T)}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 2 }}>
          {SHOW_MASCOTS && gear !== "none" ? (
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <CharacterWeather width={76} gear={gear} />
            </View>
          ) : null}
          <View style={{ gap: 6, flex: 1 }}>
            {advice.map((a, i) => (
              <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name={a.icon as never} size={17} color={a.tone === "warn" ? DS.bad : W} style={{ opacity: a.tone === "ok" ? 0.6 : 1 }} />
                <Text w="semi" style={{ fontSize: 12.5, color: W, flex: 1 }}>
                  {a.text}
                </Text>
              </View>
            ))}
          </View>
          </View>
        </Glass>

        {/* منحنى الساعات */}
        <Glass style={{ padding: 14 }}>
          <Text w="bold" style={{ fontSize: 15, color: W, marginBottom: 8 }}>
            ساعة بساعة · 48 ساعة
          </Text>
          {hours.length > 1 ? <HourlyChart hours={hours} selected={Math.min(sel, hours.length - 1)} onSelect={setSel} theme={DARK} units={units} /> : null}
          {sel !== 0 ? (
            <Pressable onPress={() => { setSel(0); setTab("today"); }} hitSlop={8} style={{ alignSelf: "flex-start", marginTop: 4 }}>
              <Text w="bold" style={{ fontSize: 12, color: "#93C5FD" }}>
                العودة إلى الآن
              </Text>
            </Pressable>
          ) : null}
        </Glass>

        {/* جودة الهواء */}
        {w.aqi ? (
          <Glass style={{ padding: 16, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text w="bold" style={{ fontSize: 15, color: W }}>
                جودة الهواء
              </Text>
              <View style={{ backgroundColor: aqiInfo(w.aqi.us).color, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4 }}>
                <Text w="bold" style={{ color: W, fontSize: 13 }}>
                  {Math.round(w.aqi.us)} · {aqiInfo(w.aqi.us).label}
                </Text>
              </View>
            </View>
            <Text style={{ fontSize: 12, color: W, opacity: 0.75 }}>{aqiInfo(w.aqi.us).hint}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {aqiBreakdown(w.aqi).map((x) => (
                <View key={x.label} style={{ backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }}>
                  <Text style={{ fontSize: 10.5, color: W, opacity: 0.6 }}>{x.label}</Text>
                  <Text w="bold" style={{ fontSize: 12.5, color: W }}>
                    {x.value}
                  </Text>
                </View>
              ))}
            </View>
          </Glass>
        ) : null}

        {/* اختصارات */}
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[
            { icon: "earth-outline", label: "الرادار والخرائط", on: () => router.push({ pathname: "/weather-map", params: { lat: String(city.lat), lng: String(city.lng), name: city.name } }) },
            { icon: "git-compare-outline", label: "مقارنة المدن", on: () => router.push("/weather-compare") },
          ].map((b) => (
            <Pressable key={b.label} onPress={b.on} accessibilityLabel={b.label} style={{ flex: 1, backgroundColor: DS.glassStrong, borderRadius: 20, paddingVertical: 12, alignItems: "center", gap: 4 }}>
              <Ionicons name={b.icon as never} size={20} color={W} />
              <Text w="semi" style={{ fontSize: 11.5, color: W }}>
                {b.label}
              </Text>
            </Pressable>
          ))}
        </View>
        {error ? <Text style={{ fontSize: 11, color: W, opacity: 0.6, textAlign: "center" }}>{error}</Text> : null}
      </ScrollView>
    </View>
  );
}
