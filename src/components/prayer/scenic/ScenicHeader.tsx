import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import type { PrayerTheme2 } from "@/constants/prayerThemes2";
import { fmtDateFull, fmtTimeDate, todayISO } from "@/lib/common/dates";
import { CITY, PRAYER_LABELS, PRAYER_METHODS } from "@/lib/islamic/prayer";
import { useSettings } from "@/store/settings/useSettings";
import { LiveBar, LiveCountdown, Toggle, type NextT } from "./LiveBits";

type Props = {
  theme: PrayerTheme2;
  chipBg: string;
  next: NextT;
  top: number;
  side: number;
  land: boolean;
  panelW: number;
  onOpenWeather: () => void;
  onOpenTools: () => void;
  onLayoutHeight: (h: number) => void;
};

/** الترويسة: أزرار الأدوات والأذكار والإعدادات، العنوان، وبطاقة العدّاد */
export function ScenicHeader({ theme, chipBg, next, top, side, land, panelW, onOpenWeather: openWeather, onOpenTools, onLayoutHeight }: Props) {
  const router = useRouter();
  const prayerMethod = useSettings((s) => s.prayerMethod);
  const prayerNotify = useSettings((s) => s.prayerNotify);
  const location = useSettings((s) => s.location);
  const toggleNotify = useSettings((s) => s.toggleNotify);

  return (
    <View
      style={{ paddingTop: top + 8, paddingHorizontal: 16 + side, marginEnd: land ? panelW : 0 }}
      onLayout={(e) => onLayoutHeight(e.nativeEvent.layout.height)}
    >
      <View className="flex-row items-center justify-between">
        <View style={{ width: 84, alignItems: "flex-start" }}>
          <Pressable
            onPress={onOpenTools}
            hitSlop={8}
            className="w-9 h-9 rounded-full items-center justify-center"
            style={{ backgroundColor: chipBg }}
            accessibilityLabel="أدوات الصلاة"
          >
            <Ionicons name="apps-outline" size={18} color={theme.ink} />
          </Pressable>
        </View>
        <View className="flex-row gap-2" style={{ width: 84, justifyContent: "flex-end" }}>
          <Pressable
            onPress={() => router.push({ pathname: "/prayer-settings", params: { s: "dhikr" } } as never)}
            hitSlop={8}
            className="w-9 h-9 rounded-full items-center justify-center"
            style={{ backgroundColor: chipBg }}
            accessibilityLabel="الأذكار"
          >
            <Ionicons name="sparkles-outline" size={18} color={theme.ink} />
          </Pressable>
          <Pressable
            onPress={() => router.push("/prayer-settings" as never)}
            hitSlop={8}
            className="w-9 h-9 rounded-full items-center justify-center"
            style={{ backgroundColor: chipBg }}
            accessibilityLabel="إعدادات الصلاة"
          >
            <Ionicons name="settings-outline" size={18} color={theme.ink} />
          </Pressable>
        </View>
      </View>

      <Pressable onPress={openWeather} accessibilityLabel="فتح الطقس" style={{ marginTop: 6 }}>
        <Text w="bold" style={{ color: theme.ink, fontSize: 28, lineHeight: 40 }}>
          الصلاة القادمة
        </Text>
        <Text style={{ color: theme.ink, opacity: 0.75, fontSize: 12 }}>
          {fmtDateFull(todayISO())} • {location?.name ?? CITY.name} • {PRAYER_METHODS[prayerMethod].label}
        </Text>
      </Pressable>

      {theme.night ? (
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 14, marginBottom: 8, gap: 14 }}>
          <Toggle on={!!prayerNotify[next.key]} onPress={() => toggleNotify(next.key)} />
          <Pressable onPress={openWeather} accessibilityLabel="فتح الطقس">
            <Text style={{ color: Clr.white, opacity: 0.85, fontSize: 12 }}>
              {PRAYER_LABELS[next.key]} • {fmtTimeDate(next.time)}
            </Text>
            <LiveCountdown next={next} color={Clr.white} size={24} />
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={openWeather}
          accessibilityLabel="فتح الطقس"
          style={{
            marginTop: 14,
            marginBottom: 8,
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderRadius: 14,
            backgroundColor: theme.card,
            shadowColor: "#000000",
            shadowOpacity: 0.12,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 3,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="flame" size={14} color={theme.accent} />
              <Text w="semi" style={{ color: theme.accent, fontSize: 12 }}>
                {PRAYER_LABELS[next.key]}
              </Text>
            </View>
            <Text style={{ color: theme.cardInk, opacity: 0.6, fontSize: 12, fontVariant: ["tabular-nums"] }}>{fmtTimeDate(next.time)}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 2 }}>
            <Text style={{ color: theme.cardInk, opacity: 0.7, fontSize: 12 }}>المتبقي</Text>
            <LiveCountdown next={next} color={theme.cardInk} size={22} />
          </View>
          <LiveBar next={next} color={theme.accent} track="rgba(16,49,90,0.1)" />
        </Pressable>
      )}
    </View>
  );
}
