import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Accelerometer } from "expo-sensors";
import { Text } from "@/components/ui/Text";
import { SHAKE_TARGET } from "@/lib/alarmChallenge";

/** هزّ الهاتف SHAKE_TARGET مرة. إن لم يتوفر الحسّاس يُستبدل بالنقر حتى لا يبقى المنبّه بلا مخرج */
export function ShakeChallenge({ onSolved }: { onSolved: () => void }) {
  const [count, setCount] = useState(0);
  const [sensor, setSensor] = useState(true);
  const n = useRef(0);
  const last = useRef(0);

  const bump = () => {
    n.current += 1;
    setCount(n.current);
    if (n.current === SHAKE_TARGET) onSolved();
  };

  useEffect(() => {
    let sub: { remove: () => void } | null = null;
    let alive = true;
    (async () => {
      try {
        if (!(await Accelerometer.isAvailableAsync())) throw new Error("no sensor");
        Accelerometer.setUpdateInterval(80);
        sub = Accelerometer.addListener(({ x, y, z }) => {
          const g = Math.sqrt(x * x + y * y + z * z);
          const t = Date.now();
          if (alive && g > 1.9 && t - last.current > 250 && n.current < SHAKE_TARGET) {
            last.current = t;
            bump();
          }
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

  const pct = Math.min(1, count / SHAKE_TARGET);
  return (
    <View className="items-center">
      <Text w="semi" className="text-red-100 mb-4">
        {sensor ? "هزّ الهاتف بقوة" : "الحسّاس غير متوفر: اضغط الزر بسرعة"}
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
            {Math.max(0, SHAKE_TARGET - count)}
          </Text>
          <Ionicons name="phone-portrait-outline" size={30} color={Clr.white} />
        </View>
      </Pressable>
    </View>
  );
}
