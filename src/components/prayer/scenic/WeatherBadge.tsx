import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { ICON_OF, kindOf, labelOf } from "@/lib/forecast/weather";
import { fmtTemp } from "@/lib/forecast/weatherInsights";
import type { useWeather } from "@/store/personal/useWeather";

type WeatherState = ReturnType<typeof useWeather.getState>;

type Props = {
  wx: WeatherState["cache"][string] | undefined;
  fresh: boolean;
  units: WeatherState["units"];
  bottom: number;
  start: number;
  onPress: () => void;
};

/** شارة الطقس: تلميح بصري بأن السماء تفتح الطقس */
export function WeatherBadge({ wx, fresh, units, bottom, start, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityLabel="فتح الطقس"
      style={{
        position: "absolute",
        bottom,
        start,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 18,
        backgroundColor: "rgba(10,20,40,0.38)",
      }}
    >
      <Ionicons name={(wx ? ICON_OF[kindOf(wx.now.code)] : "partly-sunny") as never} size={16} color={Clr.white} />
      <Text w="semi" className="text-white text-xs">
        {wx && fresh ? `${fmtTemp(wx.now.temp, units)} • ${labelOf(wx.now.code, wx.now.isDay)}` : "الطقس"}
      </Text>
      <Ionicons name="chevron-back" size={14} color={Clr.white} style={{ opacity: 0.8 }} />
    </Pressable>
  );
}
