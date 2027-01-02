import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import type { PrayerTheme2 } from "@/constants/prayerThemes2";
import { fmtTimeDate } from "@/lib/common/dates";
import { PRAYER_LABELS, PRAYER_ORDER } from "@/lib/islamic/prayer";
import type { PrayerKey } from "@/types";
import { ICON_OF_PRAYER, MUTED, ROW_H } from "./constants";

type Props = {
  k: PrayerKey;
  index: number;
  time: Date;
  theme: PrayerTheme2;
  isNext: boolean;
  prayed: boolean;
  past: boolean;
  fard: boolean;
  notifyOn: boolean;
  iqama?: number;
  nextAccent: string;
  onTogglePrayed: () => void;
  onToggleNotify: () => void;
};

/** صف صلاة واحد في الخطّ الزمني */
export function PrayerRow({
  k,
  index: i,
  time,
  theme,
  isNext,
  prayed,
  past,
  fard,
  notifyOn: on,
  iqama: iq,
  nextAccent,
  onTogglePrayed,
  onToggleNotify,
}: Props) {
  const status = isNext
    ? "التالية"
    : prayed
      ? "تمت الصلاة"
      : !fard
        ? "وقت الشروق"
        : past
          ? "لم تُسجَّل"
          : "قادمة";
  return (
    <View style={{ height: ROW_H, flexDirection: "row", alignItems: "center" }}>
      {/* خط الخطّ الزمني بين الدوائر */}
      <View
        style={{
          position: "absolute",
          start: 19,
          width: 2,
          top: i === 0 ? ROW_H / 2 : 0,
          bottom: i === PRAYER_ORDER.length - 1 ? ROW_H / 2 : 0,
          backgroundColor: "rgba(255,255,255,0.14)",
        }}
      />
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: isNext ? theme.accent : prayed ? "rgba(52,199,89,0.3)" : "rgba(255,255,255,0.1)",
        }}
      >
        <Ionicons
          name={(prayed ? "checkmark" : ICON_OF_PRAYER[k]) as never}
          size={19}
          color={isNext ? Clr.white : prayed ? "#5EE08A" : "rgba(255,255,255,0.78)"}
        />
        {isNext ? (
          <View
            style={{
              position: "absolute",
              top: -1,
              end: -1,
              width: 11,
              height: 11,
              borderRadius: 6,
              backgroundColor: "#34C759",
              borderWidth: 2,
              borderColor: theme.ground,
            }}
          />
        ) : null}
      </View>

      <View style={{ flex: 1, marginStart: 12 }}>
        <Text w={isNext ? "bold" : "semi"} style={{ color: Clr.white, fontSize: 15, opacity: isNext || !past ? 1 : 0.75 }}>
          {PRAYER_LABELS[k]}
        </Text>
        <Text numberOfLines={1} style={{ color: isNext ? nextAccent : MUTED, fontSize: 11 }}>
          {status}
          {iq ? ` • إقامة ${fmtTimeDate(new Date(time.getTime() + iq * 60000))}` : ""}
        </Text>
      </View>

      <Text w="bold" style={{ color: Clr.white, fontSize: 15, fontVariant: ["tabular-nums"], opacity: isNext || !past ? 1 : 0.75 }}>
        {fmtTimeDate(time)}
      </Text>

      {fard ? (
        <Pressable onPress={onTogglePrayed} hitSlop={10} accessibilityLabel="صليت" style={{ marginStart: 12 }}>
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1.5,
              borderColor: prayed ? "#34C759" : "rgba(255,255,255,0.5)",
              backgroundColor: prayed ? "#34C759" : "transparent",
            }}
          >
            {prayed ? <Ionicons name="checkmark" size={14} color={Clr.white} /> : null}
          </View>
        </Pressable>
      ) : (
        <View style={{ width: 22, marginStart: 12 }} />
      )}
      <Pressable onPress={onToggleNotify} hitSlop={10} style={{ marginStart: 10 }}>
        <Ionicons name={on ? "notifications" : "notifications-off-outline"} size={19} color={Clr.white} style={{ opacity: on ? 1 : 0.5 }} />
      </Pressable>
    </View>
  );
}
