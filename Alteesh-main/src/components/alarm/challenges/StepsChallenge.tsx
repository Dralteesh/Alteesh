import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Accelerometer } from "expo-sensors";
import { Text } from "@/components/ui/Text";

/** امشِ عدد الخطوات المطلوب: عدّ الخطوات من مقياس التسارع (بلا إذن إضافي). يُستبدل بالنقر إن غاب الحسّاس */
export function StepsChallenge({ target, onSolved }: { target: number; onSolved: () => void }) {
  const [count, setCount] = useState(0);
  const [sensor, setSensor] = useState(true);
  const n = useRef(0);
  const last = useRef(0);
  const above = useRef(false);

  const bump = () => {
    if (n.current >= target) return;
    n.current += 1;
    setCount(n.current);
    if (n.current === target) onSolved();
  };

  useEffect(() => {
    let sub: { remove: () => void } | null = null;
    let alive = true;
    (async () => {
      try {
        if (!(await Accelerometer.isAvailableAsync())) throw new Error("no sensor");
        Accelerometer.setUpdateInterval(50);
        sub = Accelerometer.addListener(({ x, y, z }) => {
          const g = Math.sqrt(x * x + y * y + z * z);
          const isAbove = g > 1.18;
          const t = Date.now();
          if (alive && isAbove && !above.current && t - last.current > 350) {
            last.current = t;
            bump();
          }
          above.current = isAbove;
        });
      } catch {
        if (alive) setSensor(false);
      }
    })();
    return () => {
      alive = false;
      sub?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pct = Math.min(1, count / target);
  return (
    <View className="items-center">
      <Text w="semi" className="text-red-100 mb-4">
        {sensor ? "امشِ وهاتفك معك" : "الحسّاس غير متوفر: اضغط الزر عند كل خطوة"}
      </Text>
      <Pressable disabled={sensor} onPress={bump}>
        <View
          style={{
            width: 190,
            height: 190,
            borderRadius: 95,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.25)",
            borderWidth: 6,
            borderColor: "rgba(255,255,255,0.5)",
            overflow: "hidden",
          }}
        >
          <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: `${pct * 100}%`, backgroundColor: "#FDBA74" }} />
          <Text w="bold" style={{ fontSize: 44, color: Clr.white }}>
            {Math.max(0, target - count)}
          </Text>
          <Ionicons name="walk" size={30} color={Clr.white} />
        </View>
      </Pressable>
    </View>
  );
}
