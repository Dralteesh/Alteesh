import { Pressable } from "@/components/ui/Press";
import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { DAYS_SHORT, WEEK_ORDER } from "@/constants/arabic";
import { RED, GREEN, INK, MUTED } from "./theme";
import { s } from "./styles";

function DayCircle({
  num,
  count,
  isToday,
  selected,
  onPress,
  onLong,
}: {
  num: number;
  count: number;
  isToday: boolean;
  selected: boolean;
  onPress: () => void;
  onLong: () => void;
}) {
  const sc = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.spring(sc, { toValue: selected ? 1.14 : 1, useNativeDriver: true, friction: 5 }).start();
  }, [selected, sc]);
  const press = (v: number) => Animated.spring(sc, { toValue: v, useNativeDriver: true, friction: 6 }).start();
  const has = count > 0;
  const bg = selected ? RED : has ? INK : "#E7E7E7";
  const fg = selected || has ? "#fff" : MUTED;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLong}
      onPressIn={() => press(0.9)}
      onPressOut={() => press(selected ? 1.14 : 1)}
      accessibilityLabel={`${num}`}
      style={{ flex: 1, alignItems: "center" }}
    >
      <Animated.View
        style={{
          width: 42,
          height: 42,
          borderRadius: 21,
          backgroundColor: bg,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: isToday ? 3 : 0,
          borderColor: isToday ? GREEN : "transparent",
          transform: [{ scale: sc }],
        }}
      >
        <Text w="bold" style={{ color: fg, fontSize: 16 }}>
          {num}
        </Text>
        {count > 1 ? (
          <View style={s.badge}>
            <Text w="bold" style={{ color: INK, fontSize: 9, lineHeight: 12 }}>
              {count}
            </Text>
          </View>
        ) : null}
      </Animated.View>
      <View
        style={{ width: 6, height: 6, borderRadius: 3, marginTop: 5, backgroundColor: isToday ? GREEN : "transparent" }}
      />
    </Pressable>
  );
}

export function WeekStrip({
  counts,
  dates,
  todayIndex,
  selected,
  onSelect,
  onAdd,
}: {
  counts: Record<number, number>;
  dates: string[];
  todayIndex: number;
  selected: number | null;
  onSelect: (d: number) => void;
  onAdd: (date: string) => void;
}) {
  return (
    <View>
      <View style={s.row}>
        {WEEK_ORDER.map((d) => (
          <Text key={d} style={[s.weekLabel, selected === d && { color: RED }]}>
            {DAYS_SHORT[d]}
          </Text>
        ))}
      </View>
      <View style={{ height: 6 }} />
      <View style={s.row}>
        {WEEK_ORDER.map((d, i) => (
          <DayCircle
            key={d}
            num={Number(dates[i].slice(8, 10))}
            count={counts[d] ?? 0}
            isToday={d === todayIndex}
            selected={selected === d}
            onPress={() => onSelect(d)}
            onLong={() => onAdd(dates[i])}
          />
        ))}
      </View>
    </View>
  );
}