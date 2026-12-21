import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { DAYS } from "@/constants/arabic";
import { CHALLENGE_LABELS } from "@/lib/alarmChallenge";
import { addDays, toISO } from "@/lib/dates";
import { type AlarmItem } from "@/types";
import { RED, INK, MUTED, type IconName } from "./theme";
import { s } from "./styles";
import { describe, timeParts } from "./alarmText";
import { BigTime } from "./BigTime";

export function NextWakeupCard({
  alarm,
  at,
  now,
  onPress,
}: {
  alarm: AlarmItem;
  at: Date;
  now: Date;
  onPress: () => void;
}) {
  const ms = Math.max(0, at.getTime() - now.getTime());
  const hours = Math.floor(ms / 3_600_000);
  const mins = Math.floor(ms / 60_000) % 60;
  const [time, suffix] = timeParts(alarm);
  const todayISO = toISO(now);
  const atISO = toISO(at);
  const day = atISO === todayISO ? "اليوم" : atISO === addDays(todayISO, 1) ? "غدًا" : DAYS[at.getDay()];
  const ch = CHALLENGE_LABELS[alarm.challenge ?? "math"];

  return (
    <View style={s.nextCard}>
      <View style={s.rowBetween}>
        <View>
          <Text w="bold" style={{ color: RED, fontSize: 13 }}>
            {day}
          </Text>
          <Text style={{ color: MUTED, fontSize: 11 }}>
            يرنّ بعد {hours} س {mins} د
          </Text>
        </View>
        <BigTime time={time} suffix={suffix} size={44} suffixSize={16} />
      </View>
      <View style={{ height: 12 }} />
      <View style={[s.row, { gap: 10 }]}>
        <OptionTile label="طريقة الإيقاف" value={ch.label} icon={ch.icon as IconName} onPress={onPress} />
        <OptionTile label="التكرار" value={describe(alarm)} icon="calendar-outline" onPress={onPress} />
      </View>
    </View>
  );
}

function OptionTile({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  icon: IconName;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={s.tile}>
      <View style={{ height: 64 }}>
        <Text w="bold" style={{ fontSize: 10, color: MUTED }}>
          {label}
        </Text>
        <Text w="bold" numberOfLines={1} style={{ fontSize: 13, color: INK }}>
          {value}
        </Text>
        <View style={{ position: "absolute", top: 0, end: 0 }}>
          <Ionicons name="chevron-back" size={16} color={INK} />
        </View>
        <View style={{ position: "absolute", bottom: 0, start: 0 }}>
          <Ionicons name={icon} size={26} color={RED} style={{ opacity: 0.85 }} />
        </View>
      </View>
    </Pressable>
  );
}