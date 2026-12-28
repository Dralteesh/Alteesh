import { ClrLight as Clr } from "@/design/ui";
import { useEffect, useMemo, type ReactNode } from "react";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Line } from "react-native-svg";
import { rng, type SkyLayerProps } from "./shared";

type FallProps = {
  W: number;
  H: number;
  tileH: number;
  /** مدة قطع بلاطة واحدة بالميلي ثانية */
  dur: number;
  /** ميلان الحاوية بالدرجات (اتجاه الرياح) */
  angle: number;
  /** سعة التمايل الأفقي (للثلج) */
  sway?: number;
  swayMs?: number;
  children: ReactNode;
};

function Fall({ W, H, tileH, dur, angle, sway = 0, swayMs = 3200, children }: FallProps) {
  const OW = Math.round(W * 1.5);
  const OH = Math.round(H * 1.5);
  const tiles = Math.ceil(OH / tileH) + 1;
  const y = useSharedValue(0);
  const s = useSharedValue(0.5);
  useEffect(() => {
    y.value = 0;
    y.value = withRepeat(withTiming(tileH, { duration: dur, easing: Easing.linear }), -1, false);
    if (sway > 0) s.value = withRepeat(withTiming(1, { duration: swayMs, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => {
      cancelAnimation(y);
      cancelAnimation(s);
    };
  }, [y, s, tileH, dur, sway, swayMs]);
  const st = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { translateX: (s.value - 0.5) * 2 * sway }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: -(OW - W) / 2,
        top: -(OH - H) / 2,
        width: OW,
        height: OH,
        transform: [{ rotate: `${-angle}deg` }],
      }}
    >
      <Animated.View style={[{ position: "absolute", left: 0, top: -tileH, width: OW, height: tiles * tileH }, st]}>
        {Array.from({ length: tiles }, (_, i) => (
          <Svg key={i} width={OW} height={tileH} style={{ position: "absolute", left: 0, top: i * tileH }}>
            {children}
          </Svg>
        ))}
      </Animated.View>
    </Animated.View>
  );
}

const TILE_H = 640;
/** المساحة المرجعية لأعداد القطرات/الندف (360×520) */
const REF_AREA = 360 * 520;

type RainLayerSpec = { len: [number, number]; sw: number; op: [number, number]; speed: number; count: number; seed: number };

function RainLayer({ W, H, spec, color, angle, scale }: { W: number; H: number; spec: RainLayerSpec; color: string; angle: number; scale: number }) {
  const OW = Math.round(W * 1.5);
  const drops = useMemo(() => {
    const r = rng(spec.seed);
    const n = Math.max(4, Math.round((spec.count * (OW * TILE_H)) / REF_AREA));
    return Array.from({ length: n }, (_, i) => {
      const l = (spec.len[0] + r() * (spec.len[1] - spec.len[0])) * scale;
      const x = r() * OW;
      const y = r() * (TILE_H - l);
      const o = spec.op[0] + r() * (spec.op[1] - spec.op[0]);
      return <Line key={i} x1={x} y1={y} x2={x} y2={y + l} stroke={color} strokeWidth={spec.sw} strokeOpacity={o} strokeLinecap="round" />;
    });
  }, [OW, spec, color, scale]);
  return (
    <Fall W={W} H={H} tileH={TILE_H} dur={Math.round((TILE_H / (spec.speed * (0.6 + 0.4 * scale))) * 1000)} angle={angle}>
      {drops}
    </Fall>
  );
}

export function Rain({ p }: { p: SkyLayerProps }) {
  const { level, wind, night, width: W, height: H, kind } = p;
  const light = kind === "drizzle";
  const lv = light ? 0.45 : level === 1 ? 0.8 : level === 2 ? 1.25 : 1.8;
  const scale = light ? 0.65 : 1;
  const angle = (wind === 0 ? 4 : wind === 1 ? 10 : 18) + (kind === "storm" ? 4 : 0);
  const color = night ? "#BFD4FF" : "#DCEBFF";
  const layers: RainLayerSpec[] = [
    { len: [10, 18], sw: 0.9, op: [0.22, 0.4], speed: 650, count: 30 * lv, seed: 101 },
    { len: [18, 30], sw: 1.3, op: [0.32, 0.55], speed: 950, count: 22 * lv, seed: 202 },
    { len: [30, 52], sw: 1.8, op: [0.42, 0.7], speed: 1350, count: 11 * lv, seed: 303 },
  ];
  return (
    <>
      {layers.map((l, i) => (
        <RainLayer key={i} W={W} H={H} spec={l} color={color} angle={angle} scale={scale} />
      ))}
    </>
  );
}

type SnowLayerSpec = { r: [number, number]; op: [number, number]; speed: number; count: number; sway: number; swayMs: number; seed: number };

function SnowLayer({ W, H, spec, angle }: { W: number; H: number; spec: SnowLayerSpec; angle: number }) {
  const OW = Math.round(W * 1.5);
  const flakes = useMemo(() => {
    const r = rng(spec.seed);
    const n = Math.max(4, Math.round((spec.count * (OW * TILE_H)) / REF_AREA));
    return Array.from({ length: n }, (_, i) => {
      const rad = spec.r[0] + r() * (spec.r[1] - spec.r[0]);
      const x = r() * OW;
      const y = rad + r() * (TILE_H - rad * 2);
      const o = spec.op[0] + r() * (spec.op[1] - spec.op[0]);
      return <Circle key={i} cx={x} cy={y} r={rad} fill={Clr.white} fillOpacity={o} />;
    });
  }, [OW, spec]);
  return (
    <Fall W={W} H={H} tileH={TILE_H} dur={Math.round((TILE_H / spec.speed) * 1000)} angle={angle} sway={spec.sway} swayMs={spec.swayMs}>
      {flakes}
    </Fall>
  );
}

export function Snow({ p }: { p: SkyLayerProps }) {
  const { level, wind, width: W, height: H } = p;
  const lv = level === 1 ? 0.8 : level === 2 ? 1.4 : 2.1;
  const sp = wind === 0 ? 1 : wind === 1 ? 1.35 : 1.8;
  const angle = wind === 0 ? 0 : wind === 1 ? 8 : 16;
  const layers: SnowLayerSpec[] = [
    { r: [1, 1.8], op: [0.5, 0.8], speed: 28 * sp, count: 40 * lv, sway: 10, swayMs: 4200, seed: 11 },
    { r: [1.8, 3], op: [0.65, 0.9], speed: 50 * sp, count: 26 * lv, sway: 16, swayMs: 3600, seed: 22 },
    { r: [3, 5], op: [0.8, 1], speed: 85 * sp, count: 12 * lv, sway: 24, swayMs: 3000, seed: 33 },
  ];
  return (
    <>
      {layers.map((l, i) => (
        <SnowLayer key={i} W={W} H={H} spec={l} angle={angle} />
      ))}
    </>
  );
}
