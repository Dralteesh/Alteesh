import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import type { City, Weather } from "@/lib/forecast/weather";
import { W, roundBtn } from "@/components/weather/weatherBits";

type Props = {
  /** المسافة العلوية (insets.top) */
  top: number;
  side: number;
  cities: City[];
  index: number;
  city: City;
  loading: boolean;
  w: Weather | undefined;
  setIndex: (i: number) => void;
  setSheet: (v: boolean) => void;
  setOptSheet: (v: boolean) => void;
};

/** الترويسة الثابتة فوق الصفحات: الخيارات، اسم المدينة مع التنقل بين المدن، وإضافة مدينة */
export function WeatherHeader({ top, side, cities, index, city, loading, w, setIndex, setSheet, setOptSheet }: Props) {
  return (
    <View style={{ position: "absolute", top: top + 8, start: 16 + side, end: 16 + side, zIndex: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      {roundBtn("options-outline", "الوحدات والتنبيهات", () => setOptSheet(true))}
      <View style={{ alignItems: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {cities.length > 1 ? (
            <Pressable hitSlop={10} onPress={() => setIndex(index + 1)} accessibilityLabel="المدينة التالية">
              <Ionicons name="chevron-back" size={18} color={W} style={{ opacity: 0.7 }} />
            </Pressable>
          ) : null}
          <Pressable onPress={() => setSheet(true)} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Ionicons name="location" size={16} color={W} />
            <Text w="bold" numberOfLines={1} style={{ fontSize: 18, color: W, maxWidth: 170 }}>
              {city.name}
            </Text>
          </Pressable>
          {cities.length > 1 ? (
            <Pressable hitSlop={10} onPress={() => setIndex(index - 1)} accessibilityLabel="المدينة السابقة">
              <Ionicons name="chevron-forward" size={18} color={W} style={{ opacity: 0.7 }} />
            </Pressable>
          ) : null}
        </View>
        <Text style={{ fontSize: 11, color: W, opacity: 0.6, marginTop: 1 }}>
          {loading ? "جارٍ التحديث…" : w ? `آخر تحديث ${new Date(w.fetchedAt).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" })}` : "الطقس"}
        </Text>
      </View>
      {roundBtn("add", "المدن", () => setSheet(true))}
    </View>
  );
}
