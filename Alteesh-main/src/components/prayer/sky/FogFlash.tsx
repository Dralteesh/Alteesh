import { ClrLight as Clr } from "@/design/ui";
import { useEffect, useId } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from "react-native-svg";
import { cleanId, type SkyLayerProps } from "./shared";

function FogBand({ W, y, h, dur, amp, op, color, phase, reduced }: { W: number; y: number; h: number; dur: number; amp: number; op: number; color: string; phase: number; reduced: boolean }) {
  const id = cleanId(useId());
  const p = useSharedValue(phase);
  useEffect(() => {
    if (reduced) return undefined;
    p.value = phase;
    p.value = withRepeat(withTiming(1, { duration: dur, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(p);
  }, [p, phase, dur, reduced]);
  const BW = Math.round(W * 1.7);
  const st = useAnimatedStyle(() => ({
    opacity: op * (0.72 + 0.28 * p.value),
    transform: [{ translateX: (p.value - 0.5) * 2 * amp }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: -(BW - W) / 2, top: y, width: BW, height: h }, st]}>
      <Svg width={BW} height={h}>
        <Defs>
          <RadialGradient id={id} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={color} stopOpacity={0.9} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={BW * 0.28} cy={h * 0.55} rx={BW * 0.3} ry={h * 0.46} fill={`url(#${id})`} />
        <Ellipse cx={BW * 0.6} cy={h * 0.45} rx={BW * 0.36} ry={h * 0.5} fill={`url(#${id})`} />
        <Ellipse cx={BW * 0.86} cy={h * 0.6} rx={BW * 0.24} ry={h * 0.4} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

export function Fog({ p, reduced }: { p: SkyLayerProps; reduced: boolean }) {
  const { kind, level, night, width: W, zoneBottom } = p;
  const color = night ? "#9AA2C8" : "#EEF0F6";
  if (kind === "fog") {
    const k = level >= 3 ? 1.2 : 1;
    return (
      <>
        <FogBand W={W} y={zoneBottom - 120} h={150} dur={16000} amp={46} op={Math.min(0.9, 0.5 * k)} color={color} phase={0.1} reduced={reduced} />
        <FogBand W={W} y={zoneBottom - 30} h={170} dur={21000} amp={64} op={Math.min(0.9, 0.42 * k)} color={color} phase={0.6} reduced={reduced} />
        <FogBand W={W} y={zoneBottom + 50} h={190} dur={26000} amp={80} op={Math.min(0.9, 0.5 * k)} color={color} phase={0.35} reduced={reduced} />
      </>
    );
  }
  // رذاذ/مطر/ثلج/عاصفة: غشاوة خفيفة عند الأفق تكمل الجو
  return <FogBand W={W} y={zoneBottom - 20} h={170} dur={24000} amp={60} op={0.2} color={color} phase={0.4} reduced={reduced} />;
}

const FLICKER_MS = 55 + 90 + 45 + 420;

/** وميض برق دوري: ومضات متتالية سريعة ثم خمود، مع صاعقة ترسم عند الوميض */
export function Flash({ delay, cycle, x, W, zoneTop, zoneBottom, reduced }: { delay: number; cycle: number; x: number; W: number; zoneTop: number; zoneBottom: number; reduced: boolean }) {
  const v = useSharedValue(0);
  useEffect(() => {
    if (reduced) return undefined;
    const flicker = withSequence(
      withTiming(0.55, { duration: 55 }),
      withTiming(0.05, { duration: 90 }),
      withTiming(0.85, { duration: 45 }),
      withTiming(0, { duration: 420, easing: Easing.out(Easing.quad) }),
    );
    v.value = withRepeat(withSequence(withDelay(delay, flicker), withTiming(0, { duration: Math.max(100, cycle - delay - FLICKER_MS) })), -1, false);
    return () => cancelAnimation(v);
  }, [v, delay, cycle, reduced]);
  const wash = useAnimatedStyle(() => ({ opacity: v.value * 0.5 }));
  const bolt = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 1.5) }));
  const bh = Math.max(120, zoneBottom - zoneTop + 30);
  return (
    <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#DCE4FF" }, wash]} />
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: x * W - 40, top: zoneTop - 20, width: 80, height: bh }, bolt]}>
        <Svg width={80} height={bh} viewBox="0 0 100 300" preserveAspectRatio="none">
          <Path d="M58 0L40 92L64 94L32 192L56 194L22 300" fill="none" stroke="#C9D6FF" strokeWidth={9} strokeOpacity={0.3} strokeLinejoin="round" />
          <Path d="M58 0L40 92L64 94L32 192L56 194L22 300" fill="none" stroke={Clr.white} strokeWidth={3} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </>
  );
}
