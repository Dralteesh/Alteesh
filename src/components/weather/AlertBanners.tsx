import { ClrLight as Clr } from "@/design/ui";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { DS } from "@/design/tokens";
import type { Weather } from "@/lib/forecast/weather";
import { rainSoon, severeAlerts, whenText } from "@/lib/forecast/weatherInsights";
import { W } from "@/components/weather/weatherBits";

/** شريط التنبيهات: أخطر تنبيه جوي + «مطر قريب». لا يرسم شيئًا إن لم يوجد ما يُعرض */
export function AlertBanners({ w, alerts, rain }: { w: Weather; alerts: ReturnType<typeof severeAlerts>; rain: ReturnType<typeof rainSoon> | null }) {
  const hasBanner = alerts.length > 0 || (rain != null && rain.state !== "none");
  return (
    <>
      {hasBanner ? (
        <View style={{ gap: 6 }}>
          {alerts.slice(0, 1).map((a) => (
            <View key={a.kind} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: a.level === 2 ? Clr.bad : "#F59E0B", borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Ionicons name="warning" size={20} color={W} />
              <Text w="bold" numberOfLines={1} style={{ color: W, fontSize: 13, flex: 1 }}>
                {a.title} · {whenText(w, a.time)}
              </Text>
            </View>
          ))}
          {rain && rain.state !== "none" ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: DS.glassStrong, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Ionicons name="rainy-outline" size={20} color={W} />
              <Text w="semi" numberOfLines={1} style={{ color: W, fontSize: 13, flex: 1 }}>
                {rain.text}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </>
  );
}
