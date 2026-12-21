import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { HOLD_SECONDS } from "@/lib/alarmChallenge";

/** اضغط باستمرار HOLD_SECONDS ثانية؛ رفع الإصبع يعيد العدّ من الصفر */
export function HoldChallenge({ onSolved }: { onSolved: () => void }) {
  const [secs, setSecs] = useState(0);
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const solved = useRef(false);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setHolding(false);
    if (!solved.current) setSecs(0);
  };
  const start = () => {
    if (timer.current) return;
    setHolding(true);
    const t0 = Date.now();
    timer.current = setInterval(() => {
      const s = (Date.now() - t0) / 1000;
      setSecs(s);
      if (s >= HOLD_SECONDS && !solved.current) {
        solved.current = true;
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        onSolved();
      }
    }, 100);
  };
  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const pct = Math.min(1, secs / HOLD_SECONDS);
  return (
    <View className="items-center">
      <Text w="semi" className="text-red-100 mb-4">
        اضغط مطوّلًا على الزر ولا ترفع إصبعك
      </Text>
      <Pressable onPressIn={start} onPressOut={stop}>
        <View
          style={{
            width: 190,
            height: 190,
            borderRadius: 95,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: holding ? Clr.white : "rgba(255,255,255,0.25)",
            borderWidth: 6,
            borderColor: "rgba(255,255,255,0.5)",
            overflow: "hidden",
          }}
        >
          <View
            style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: `${pct * 100}%`, backgroundColor: "#FDBA74" }}
          />
          <Text w="bold" style={{ fontSize: 44, color: holding ? "#C2410C" : Clr.white }}>
            {Math.max(0, Math.ceil(HOLD_SECONDS - secs))}
          </Text>
          <Ionicons name="finger-print" size={30} color={holding ? "#C2410C" : Clr.white} />
        </View>
      </Pressable>
    </View>
  );
}
