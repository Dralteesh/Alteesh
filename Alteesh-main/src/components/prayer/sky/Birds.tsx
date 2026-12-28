import { ClrLight as Clr } from "@/design/ui";
import { useEffect } from "react";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

function Bird({ x, y, delay, reduced }: { x: number; y: number; delay: number; reduced: boolean }) {
  const f = useSharedValue(1);
  useEffect(() => {
    if (reduced) return undefined;
    f.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(0.45, { duration: 300, easing: Easing.inOut(Easing.sin) }), withTiming(1, { duration: 300, easing: Easing.inOut(Easing.sin) })), -1, false),
    );
    return () => cancelAnimation(f);
  }, [f, delay, reduced]);
  const st = useAnimatedStyle(() => ({ transform: [{ scaleY: f.value }] }));
  return (
    <Animated.View style={[{ position: "absolute", left: x, top: y }, st]}>
      <Svg width={28} height={14} viewBox="0 0 28 14">
        <Path d="M0 10Q7 0 14 9Q21 0 28 10" fill="none" stroke={Clr.white} strokeWidth={1.8} strokeLinecap="round" strokeOpacity={0.75} />
      </Svg>
    </Animated.View>
  );
}

export function Birds({ W, y, reduced }: { W: number; y: number; reduced: boolean }) {
  const p = useSharedValue(0);
  const b = useSharedValue(0.5);
  useEffect(() => {
    if (reduced) return undefined;
    p.value = 0;
    // الدورة 60ث: العبور في أول 60% ثم هدوء قبل السرب التالي
    p.value = withRepeat(withTiming(1, { duration: 60000, easing: Easing.linear }), -1, false);
    b.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => {
      cancelAnimation(p);
      cancelAnimation(b);
    };
  }, [p, b, reduced]);
  const st = useAnimatedStyle(() => {
    const q = Math.min(1, p.value * 1.65);
    return { transform: [{ translateX: -100 + q * (W + 200) }, { translateY: (b.value - 0.5) * 14 }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: y, left: 0, width: 80, height: 40 }, st]}>
      <Bird x={0} y={12} delay={0} reduced={reduced} />
      <Bird x={34} y={0} delay={140} reduced={reduced} />
      <Bird x={48} y={24} delay={280} reduced={reduced} />
    </Animated.View>
  );
}
