import { ClrLight as Clr } from "@/design/ui";
import { useEffect, useId } from "react";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, G, LinearGradient, Rect, Stop } from "react-native-svg";
import type { Kind } from "@/lib/forecast/weather";
import { SEED, WIND_F, cleanId, rng, type SkyLayerProps } from "./shared";

export type Pal = { top: string; bot: string; op: number };

export function cloudPal(kind: Kind, night: boolean, ambient: boolean): Pal {
  if (kind === "clear") return night ? { top: "#B8C2EA", bot: "#7F8AC0", op: 0.2 } : { top: Clr.white, bot: "#E3ECF8", op: ambient ? 0.26 : 0 };
  switch (kind) {
    case "partly":
      return night ? { top: "#AEB8E0", bot: "#6F7AB0", op: 0.5 } : { top: Clr.white, bot: "#DDE7F4", op: 0.62 };
    case "cloudy":
      return night ? { top: "#8E98B8", bot: "#59627F", op: 0.8 } : { top: "#EAEFF5", bot: "#B7C2D2", op: 0.82 };
    case "fog":
      return night ? { top: "#8E96B8", bot: "#5C6486", op: 0.4 } : { top: "#F3F4F8", bot: "#CBD0DD", op: 0.5 };
    case "drizzle":
    case "rain":
      return night ? { top: "#707B98", bot: "#454E6A", op: 0.86 } : { top: "#B6C2D2", bot: "#73839B", op: 0.88 };
    case "snow":
      return night ? { top: "#A9B6D4", bot: "#6E7BA0", op: 0.7 } : { top: "#F2F6FC", bot: "#C6D3E5", op: 0.74 };
    case "storm":
      return night ? { top: "#4B5470", bot: "#262C40", op: 0.92 } : { top: "#6B7488", bot: "#3A4156", op: 0.92 };
  }
}

export type CloudSpec = { key: number; w: number; y: number; dur: number; phase: number };

export function cloudSpecs(p: SkyLayerProps): CloudSpec[] {
  const { kind, level, wind, width: W, zoneTop, zoneBottom, ambient } = p;
  let n = 0;
  let wMin = 120;
  let wMax = 220;
  switch (kind) {
    case "clear":
      n = ambient ? 2 : 0;
      wMin = 90;
      wMax = 150;
      break;
    case "partly":
      n = 4;
      break;
    case "cloudy":
      n = 6;
      wMin = 190;
      wMax = 330;
      break;
    case "fog":
      n = 2;
      wMin = 160;
      wMax = 260;
      break;
    case "drizzle":
      n = 5;
      wMin = 190;
      wMax = 320;
      break;
    case "rain":
      n = level > 2 ? 6 : 5;
      wMin = 210;
      wMax = 350;
      break;
    case "snow":
      n = 5;
      wMin = 190;
      wMax = 320;
      break;
    case "storm":
      n = 6;
      wMin = 230;
      wMax = 380;
      break;
  }
  const r = rng(SEED[kind]);
  const zone = Math.max(60, zoneBottom - zoneTop);
  const out: CloudSpec[] = [];
  for (let i = 0; i < n; i++) {
    const w = wMin + r() * (wMax - wMin);
    const y = zoneTop + ((i + 0.2 + r() * 0.6) / n) * zone - w * 0.2;
    // px/ث: بطيئة وهادئة، والأكبر أسرع قليلًا (أقرب)، والرياح تضاعفها
    const speed = (4 + r() * 7) * (w / 200) * WIND_F[wind];
    out.push({ key: i, w, y, dur: Math.round(((W + w) / speed) * 1000), phase: r() });
  }
  return out;
}

function CloudShape({ w, top, bot }: { w: number; top: string; bot: string }) {
  const id = cleanId(useId());
  return (
    <Svg width={w} height={w * 0.4} viewBox="0 0 200 80">
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="80">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={bot} />
        </LinearGradient>
      </Defs>
      <G fill={`url(#${id})`}>
        <Rect x={8} y={42} width={184} height={34} rx={17} />
        <Circle cx={58} cy={44} r={26} />
        <Circle cx={100} cy={32} r={32} />
        <Circle cx={146} cy={44} r={24} />
        <Circle cx={30} cy={56} r={16} />
        <Circle cx={172} cy={58} r={16} />
      </G>
    </Svg>
  );
}

/** سحابة واحدة تنجرف عبر الشاشة بحلقة خطية؛ phase يوزّع بدايات السحب فلا تتزامن */
export function Drift({ spec, W, pal, reduced }: { spec: CloudSpec; W: number; pal: Pal; reduced: boolean }) {
  const p = useSharedValue(0);
  const { w, phase, dur } = spec;
  useEffect(() => {
    if (reduced) return undefined;
    p.value = 0;
    p.value = withRepeat(withTiming(1, { duration: dur, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(p);
  }, [p, dur, reduced]);
  const st = useAnimatedStyle(() => {
    const q = (p.value + phase) % 1;
    return { transform: [{ translateX: -w + q * (W + w) }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: spec.y, left: 0, opacity: pal.op }, st]}>
      <CloudShape w={w} top={pal.top} bot={pal.bot} />
    </Animated.View>
  );
}
