import { memo, useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useReduceMotion } from "@/hooks/ui/useReduceMotion";
import { CharacterPart } from "./Character";

/** الشخصية نائمة (مستلقية) مع تنفّس خفيف وحروف Z تطفو فوق رأسها. size = الطول الأكبر بالبكسل. */
const RATIO = 32421 / 63975; // عرض/ارتفاع الجسم الكامل

function Z({ delay, size, left, reduce }: { delay: number; size: number; left: number; reduce: boolean }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce) {
      t.value = 0.5;
      return;
    }
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false));
  }, [delay, reduce, t]);
  const st = useAnimatedStyle(() => ({
    opacity: t.value < 0.15 ? t.value / 0.15 : 1 - (t.value - 0.15) / 0.85,
    transform: [{ translateY: -t.value * size * 0.28 }, { translateX: t.value * size * 0.06 }, { scale: 0.7 + t.value * 0.5 }],
  }));
  return (
    <Animated.Text style={[{ position: "absolute", left, bottom: 0, color: "#fff", fontWeight: "800", fontSize: size * 0.12 }, st]}>Z</Animated.Text>
  );
}

export const CharacterSleep = memo(function CharacterSleep({ size }: { size: number }) {
  const reduce = useReduceMotion();
  const cw = size * RATIO;
  const room = size * 0.28;
  const breath = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    breath.value = withRepeat(withSequence(withTiming(1.035, { duration: 1600 }), withTiming(1, { duration: 1600 })), -1, true);
  }, [reduce, breath]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: "-90deg" }, { scale: breath.value }] }));

  return (
    <View style={{ width: size, height: cw + room }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ position: "absolute", left: (size - cw) / 2, top: room + cw / 2 - size / 2, width: cw, height: size }, st]}>
        <CharacterPart name="fullBody" width={cw} />
      </Animated.View>
      <View pointerEvents="none" style={{ position: "absolute", left: size * 0.06, top: 0, width: size * 0.3, height: room + cw * 0.3 }}>
        <Z delay={0} size={size} left={0} reduce={reduce} />
        <Z delay={800} size={size} left={size * 0.07} reduce={reduce} />
        <Z delay={1600} size={size} left={size * 0.14} reduce={reduce} />
      </View>
    </View>
  );
});
