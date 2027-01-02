import { useEffect, useState } from "react";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useReduceMotion } from "@/hooks/ui/useReduceMotion";
import { Skull, type SkullMood } from "./Skull";

/** سبلاش متحرك: الجمجمة تظهر وتفتح فمها ثم تتلاشى بعد جاهزية التطبيق. تُركَّب مرة واحدة في الجذر. */
export function SkullSplash() {
  const reduce = useReduceMotion();
  const [gone, setGone] = useState(false);
  const [mood, setMood] = useState<SkullMood>("idle");
  const op = useSharedValue(1);
  const sc = useSharedValue(reduce ? 1 : 0.9);

  useEffect(() => {
    if (!reduce) sc.value = withSpring(1, { damping: 9 });
    const t1 = setTimeout(() => setMood("happy"), reduce ? 0 : 250);
    const t2 = setTimeout(() => (op.value = withTiming(0, { duration: 350 })), reduce ? 500 : 1300);
    const t3 = setTimeout(() => setGone(true), reduce ? 900 : 1750);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [reduce, op, sc]);

  const style = useAnimatedStyle(() => ({ opacity: op.value, transform: [{ scale: sc.value }] }));
  if (gone) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", zIndex: 9999, elevation: 9999 },
        style,
      ]}
    >
      <Skull mood={mood} size={200} />
    </Animated.View>
  );
}
