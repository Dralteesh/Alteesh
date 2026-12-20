import { Pressable } from "@/components/ui/Press";
import { Switch, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { CHALLENGE_LABELS } from "@/lib/alarmChallenge";
import { type AlarmItem } from "@/types";
import { RED, GREEN, MUTED, type IconName } from "./theme";
import { s } from "./styles";
import { describe, timeParts } from "./alarmText";
import { BigTime } from "./BigTime";

export function AlarmRow({
  alarm,
  onToggle,
  onPress,
}: {
  alarm: AlarmItem;
  onToggle: () => void;
  onPress: () => void;
}) {
  const [time, suffix] = timeParts(alarm);
  const a = alarm.enabled ? 1 : 0.35;
  const ch = CHALLENGE_LABELS[alarm.challenge ?? "math"];
  return (
    <Pressable onPress={onPress} style={s.alarmRow}>
      <View style={s.rowBetween}>
        <BigTime time={time} suffix={suffix} size={30} suffixSize={13} alpha={a} />
        <Switch
          value={alarm.enabled}
          onValueChange={onToggle}
          thumbColor="#fff"
          trackColor={{ true: GREEN, false: "#E0E0E0" }}
          ios_backgroundColor="#E0E0E0"
        />
      </View>
      <View style={{ height: 6 }} />
      <View style={[s.row, { gap: 14, flexWrap: "wrap" }]}>
        <Tag icon="calendar-outline" text={describe(alarm)} color={RED} alpha={a} />
        <Tag icon={ch.icon as IconName} text={ch.label} color={MUTED} alpha={a} />
        {alarm.weatherLink ? <Tag icon="cloud-outline" text="مرتبط بالطقس" color={MUTED} alpha={a} /> : null}
        {alarm.label ? <Tag icon="pricetag-outline" text={alarm.label} color={MUTED} alpha={a} /> : null}
      </View>
    </Pressable>
  );
}

const Tag = ({ icon, text, color, alpha }: { icon: IconName; text: string; color: string; alpha: number }) => (
  <View style={[s.row, { gap: 4, opacity: alpha }]}>
    <Ionicons name={icon} size={12} color={color} />
    <Text w="semi" style={{ fontSize: 11, color }}>
      {text}
    </Text>
  </View>
);