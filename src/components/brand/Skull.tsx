import { memo, useEffect, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Ellipse, G, Path } from "react-native-svg";
import { useReduceMotion } from "@/hooks/ui/useReduceMotion";
import { tap } from "@/lib/platform/haptics";
import { SKULL, type Shape } from "./SkullArt";

/**
 * جمجمة العلامة (من svg.zip). الحالات:
 * idle | email | password | peek | busy | success | error | worried | happy | thinking | offline | celebrate
 * look: -1..1 اتجاه نظر العينين أفقيًا.
 */
export type SkullMood = "idle" | "email" | "password" | "peek" | "busy" | "success" | "error" | "worried" | "happy" | "thinking" | "offline" | "celebrate";

type Box = [number, number, number, number];
const VB = { x: 14000, y: 4000, w: 22800, h: 26500 };
const FULL: Box = [VB.x, VB.y, VB.x + VB.w, VB.y + VB.h];
const EYE_L: Box = [24353, 11629, 32352, 18700]; // عين يمين الشاشة
const EYE_R: Box = [15583, 11890, 23307, 19078]; // عين يسار الشاشة
const HAND_L: Box = [33202, 42995, 41221, 52400];
const HAND_R: Box = [8800, 43309, 16820, 52714];
const HAND_L_D = [-8859, -32497];
const HAND_R_D = [6690, -32500];
const NAVY = "#013A5D";

/** الوضعيات المختارة من مختبر الوضعيات (skull-poses). الوحدات: إحداثيات رسم الجمجمة. */
type Pose = {
  px: number; py: number; ps: number; // اتجاه النظر وحجم البؤبؤ
  eye: "open" | "happy" | "closed" | "flat" | "wink";
  brow: 0 | 1; by: number; bt: number; bc: "n" | "r"; // الحاجبان: ارتفاع، ميل (موجب = الداخل أخفض)، لون
  jaw: number;
  hand: number; pl: number; pr: number; fh: 0 | 1; fv: 0 | 1; // اليدان: ظهور، إزاحة، قلب أفقي/عمودي
  ex: readonly ("sweat" | "tear" | "dots" | "confetti")[];
};
const P = (o: Partial<Pose>): Pose => ({ px: 0, py: 0, ps: 1, eye: "open", brow: 0, by: 11000, bt: 0, bc: "n", jaw: 0, hand: 0, pl: 0, pr: 0, fh: 0, fv: 0, ex: [], ...o });
const WINK = P({ eye: "wink", jaw: 1800 });
const POSE: Record<SkullMood, Pose> = {
  idle: P({}),
  email: P({ px: 900, py: 700, ps: 0.75 }),
  password: P({ px: -500, py: 650, ps: 0.4, hand: 0.9, fv: 1 }),
  peek: P({ px: -150, py: -50, jaw: 500, hand: 0.95, pl: 0.9, fv: 1 }),
  busy: P({ px: 850, py: -500, ps: 0.7, jaw: 600, hand: 0.15, pl: 0.2, ex: ["dots"] }),
  success: WINK,
  happy: WINK,
  error: P({ ps: 0.9, brow: 1, by: 11850, bt: 1050, bc: "r", jaw: 2000 }),
  worried: P({ brow: 1, by: 10600, bt: -800, jaw: 450, ex: ["sweat"] }),
  thinking: P({ px: -650, py: 150, ps: 0.8, brow: 1, by: 10300, bt: -400, ex: ["dots"] }),
  offline: P({ py: 400, brow: 1, by: 11300, bt: -1000, ex: ["tear"] }),
  celebrate: P({ eye: "wink", jaw: 1800, ex: ["confetti"] }),
};
const PEEK_X = 4560; // إزاحة اليد الأفقية القصوى (وحدات الرسم)
const PEEK_ROT = 18; // دوران اليد القصوى (درجات)

const lidPath = (cx: number, cy: number, mode: Pose["eye"]) =>
  mode === "happy" || mode === "wink"
    ? `M${cx - 2800} ${cy + 700}Q${cx} ${cy - 2600} ${cx + 2800} ${cy + 700}`
    : mode === "closed"
      ? `M${cx - 2800} ${cy - 500}Q${cx} ${cy + 2000} ${cx + 2800} ${cy - 500}`
      : `M${cx - 2800} ${cy}H${cx + 2800}`;

function Layer({ items, box = FULL, s, extra, shift = [0, 0], scale, flip, inline }: { items?: readonly Shape[]; box?: Box; s: number; extra?: ReactNode; shift?: number[]; scale?: number; flip?: [number, number]; inline?: boolean }) {
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const sx = flip ? flip[0] : 1;
  const sy = flip ? flip[1] : 1;
  const k = scale ?? 1;
  const tf = k !== 1 || sx !== 1 || sy !== 1 ? `translate(${cx} ${cy}) scale(${k * sx} ${k * sy}) translate(${-cx} ${-cy})` : undefined;
  const paths = items?.map(([fill, d], i) => <Path key={i} d={d} fill={fill} />);
  return (
    <Svg
      pointerEvents="none"
      style={{ position: "absolute", left: inline ? 0 : (x0 + shift[0] - VB.x) * s, top: inline ? 0 : (y0 + shift[1] - VB.y) * s }}
      width={(x1 - x0) * s}
      height={(y1 - y0) * s}
      viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`}
    >
      {tf ? <G transform={tf}>{paths}</G> : paths}
      {extra}
    </Svg>
  );
}

type Props = { mood?: SkullMood; look?: number; size?: number };

function SkullImpl({ mood = "idle", look = 0, size = 170 }: Props) {
  const reduce = useReduceMotion();
  const s = size / VB.w;
  const pose = POSE[mood] ?? POSE.idle;
  const W = size;
  const H = Math.round(VB.h * s);
  const hidden = (VB.y + VB.h - (HAND_L[1] + HAND_L_D[1])) * s + 10;

  const hands = useSharedValue(0);
  const peek = useSharedValue(0);
  const jaw = useSharedValue(0);
  const px = useSharedValue(0);
  const py = useSharedValue(0);
  const orbit = useSharedValue(0);
  const busy = useSharedValue(0);
  const shakeX = useSharedValue(0);
  const bounce = useSharedValue(0);
  const float = useSharedValue(0);
  const peekR = useSharedValue(0);
  const dots = useSharedValue(0);
  const confetti = useSharedValue(0);

  useEffect(() => {
    const d = reduce ? 0 : 260;
    hands.value = withTiming(pose.hand, { duration: d, easing: Easing.out(Easing.cubic) });
    peek.value = withTiming(pose.pl, { duration: d });
    peekR.value = withTiming(pose.pr, { duration: d });
    // نقاط التفكير تنبض، والقصاصات تتساقط (تُثبَّت بلا حركة مع «تقليل الحركة»)
    if (pose.ex.includes("dots")) dots.value = reduce ? 1 : withRepeat(withTiming(1, { duration: 1200, easing: Easing.linear }), -1, false);
    else dots.value = 0;
    if (mood === "celebrate") confetti.value = reduce ? 1 : withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), 3, false);
    else confetti.value = 0;
    if (mood === "celebrate" && !reduce) {
      bounce.value = withRepeat(withSequence(withTiming(-14, { duration: 200, easing: Easing.out(Easing.quad) }), withSpring(0, { damping: 6 })), 6);
    }
    busy.value = mood === "busy" ? 1 : 0;
    if (mood === "busy" && !reduce) {
      orbit.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false);
      jaw.value = withRepeat(withSequence(withTiming(1100 * s, { duration: 240 }), withTiming(0, { duration: 240 })), -1);
    } else {
      orbit.value = 0;
      jaw.value = withTiming(pose.jaw * s, { duration: d });
    }
    if (mood === "error" && !reduce) {
      shakeX.value = withSequence(
        withTiming(-10, { duration: 60 }),
        withTiming(10, { duration: 90 }),
        withTiming(-8, { duration: 90 }),
        withTiming(8, { duration: 90 }),
        withTiming(0, { duration: 70 }),
      );
    }
    if (mood !== "celebrate" && mood !== "success") bounce.value = withTiming(0, { duration: d });
    if (mood === "success" && !reduce) {
      bounce.value = withSequence(withTiming(-18, { duration: 160, easing: Easing.out(Easing.quad) }), withSpring(0, { damping: 6 }));
    }
    if (!reduce && (mood === "idle" || mood === "email")) {
      float.value = withRepeat(withSequence(withTiming(-3, { duration: 1400 }), withTiming(0, { duration: 1400 })), -1);
    } else {
      float.value = withTiming(0, { duration: d });
    }
  }, [mood, pose, reduce, s, hands, peek, peekR, jaw, busy, orbit, shakeX, bounce, float, dots, confetti]);

  useEffect(() => {
    const d = reduce ? 0 : 140;
    const x = mood === "email" ? Math.max(-1, Math.min(1, look)) * pose.px : pose.px;
    px.value = withTiming(x * s, { duration: d });
    py.value = withTiming(pose.py * s, { duration: d });
  }, [mood, look, pose, s, reduce, px, py]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }, { translateY: bounce.value + float.value }],
  }));
  const jawStyle = useAnimatedStyle(() => ({ transform: [{ translateY: jaw.value }] }));
  const jawLine = useAnimatedStyle(() => ({ opacity: interpolate(jaw.value, [0, 500 * s], [0, 1], "clamp") }));
  const pupilStyle = useAnimatedStyle(() => {
    const a = orbit.value * Math.PI * 2;
    return {
      transform: [
        { translateX: px.value + Math.cos(a) * 5 * busy.value },
        { translateY: py.value + Math.sin(a) * 4 * busy.value },
      ],
    };
  });
  const dot1 = useAnimatedStyle(() => ({ opacity: interpolate(dots.value, [0, 0.2, 0.4, 1], [0.2, 1, 0.2, 0.2], "clamp") }));
  const dot2 = useAnimatedStyle(() => ({ opacity: interpolate(dots.value, [0, 0.3, 0.55, 1], [0.2, 0.2, 1, 0.2], "clamp") }));
  const dot3 = useAnimatedStyle(() => ({ opacity: interpolate(dots.value, [0, 0.5, 0.75, 1], [0.2, 0.2, 1, 0.2], "clamp") }));
  const confettiStyle = useAnimatedStyle(() => ({
    opacity: confetti.value === 0 ? 0 : interpolate(confetti.value, [0, 0.15, 0.85, 1], [0, 1, 1, 0], "clamp"),
    transform: [{ translateY: interpolate(confetti.value, [0, 1], [-6, 10]) }],
  }));
  const handLStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: peek.value * PEEK_X * s },
      { translateY: interpolate(hands.value, [0, 1], [hidden, 0]) },
      { rotate: `${peek.value * PEEK_ROT}deg` },
    ],
  }));
  const handRStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -peekR.value * PEEK_X * s },
      { translateY: interpolate(hands.value, [0, 1], [hidden, 0]) },
      { rotate: `${-peekR.value * PEEK_ROT}deg` },
    ],
  }));
  const handBox = (b: Box, dd: number[]) => ({
    position: "absolute" as const,
    left: (b[0] + dd[0] - VB.x) * s,
    top: (b[1] + dd[1] - VB.y) * s,
    width: (b[2] - b[0]) * s,
    height: (b[3] - b[1]) * s,
  });
  const flip: [number, number] = [pose.fh ? -1 : 1, pose.fv ? -1 : 1];

  const poke = () => {
    tap();
    if (reduce) return;
    bounce.value = withSequence(withTiming(-10, { duration: 120 }), withSpring(0, { damping: 8 }));
    jaw.value = withSequence(withTiming(1400 * s, { duration: 110 }), withTiming(pose.jaw * s, { duration: 160 }));
  };

  const fill = { position: "absolute" as const, left: 0, top: 0, width: W, height: H };
  const c = (b: Box) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const [elx, ely] = c(EYE_L);
  const [erx, ery] = c(EYE_R);

  const eye = (box: Box, base: Shape[], pupil: Shape[], cres: Shape[]) => (
    <>
      <Layer items={base} box={box} s={s} />
      <Animated.View pointerEvents="none" style={[fill, pupilStyle]}>
        <Layer items={pupil} box={box} s={s} scale={pose.ps} />
      </Animated.View>
      <Layer items={cres} box={box} s={s} />
    </>
  );

  return (
    <Pressable onPress={poke} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Animated.View style={[{ width: W, height: H, overflow: "hidden" }, bodyStyle]}>
        <View style={fill} pointerEvents="none">
          <Layer items={SKULL.outline} s={s} />
          {/* تجويف الفم */}
          <Animated.View style={[fill, jawLine]} pointerEvents="none">
            <Layer
              s={s}
              extra={<Path d="M20900 21800H28300V26000Q28300 26800 27500 26800H21700Q20900 26800 20900 26000Z" fill="#012A49" />}
            />
          </Animated.View>
          {/* الفك السفلي */}
          <Animated.View style={[fill, jawStyle]} pointerEvents="none">
            <Animated.View style={[fill, jawLine]} pointerEvents="none">
              <Layer
                s={s}
                extra={<Path d={SKULL.jawBase} fill={NAVY} stroke={NAVY} strokeWidth={900} strokeLinejoin="round" />}
              />
            </Animated.View>
            <Layer items={SKULL.jaw} s={s} />
          </Animated.View>
          <Layer items={SKULL.rest} s={s} />
          {eye(EYE_L, SKULL.eyeL.slice(0, 2), SKULL.eyeL.slice(2, 4), SKULL.eyeL.slice(4))}
          {eye(EYE_R, SKULL.eyeR.slice(0, 1), SKULL.eyeR.slice(1, 3), SKULL.eyeR.slice(3))}
          {/* الجفنان: مبتسمتان / مغمضتان / خط / غمزة */}
          {pose.eye !== "open" && (
            <Layer
              s={s}
              extra={
                <>
                  {([[elx, ely, pose.eye], [erx, ery, pose.eye === "wink" ? "open" : pose.eye]] as const).map(([cx, cy, m], i) =>
                    m === "open" ? null : (
                      <G key={i}>
                        <Ellipse cx={cx} cy={cy} rx={4400} ry={4000} fill="#FDFAE8" />
                        <Path d={lidPath(cx, cy, m)} stroke={NAVY} strokeWidth={800} strokeLinecap="round" fill="none" />
                      </G>
                    ),
                  )}
                </>
              }
            />
          )}
          {/* الحاجبان (الغضب أحمر؛ ميلهما من الوضعية) */}
          {pose.brow ? (
            <Layer
              s={s}
              extra={
                <Path
                  d={`M15800 ${pose.by - pose.bt}L22500 ${pose.by + pose.bt}M32600 ${pose.by - pose.bt}L25400 ${pose.by + pose.bt}`}
                  stroke={pose.bc === "r" ? "#C0353A" : NAVY}
                  strokeWidth={1000}
                  strokeLinecap="round"
                />
              }
            />
          ) : null}
          {/* عرق */}
          {pose.ex.includes("sweat") && (
            <Layer s={s} extra={<Path d="M35000 8800Q36000 10300 36000 11100A1000 1000 0 1 1 34000 11100Q34000 10300 35000 8800Z" fill="#8ACEE5" stroke={NAVY} strokeWidth={300} />} />
          )}
          {/* دمعة */}
          {pose.ex.includes("tear") && (
            <Layer s={s} extra={<Path d="M19200 19800Q20200 21300 20200 22100A1000 1000 0 1 1 18200 22100Q18200 21300 19200 19800Z" fill="#8ACEE5" stroke={NAVY} strokeWidth={300} />} />
          )}
          {/* ثلاث نقاط نابضة */}
          {pose.ex.includes("dots") &&
            [dot1, dot2, dot3].map((st, i) => (
              <Animated.View key={i} style={[fill, st]} pointerEvents="none">
                <Layer s={s} extra={<Ellipse cx={33200 + i * 1700} cy={7600 - i * 500} rx={650 + i * 150} ry={650 + i * 150} fill={NAVY} />} />
              </Animated.View>
            ))}
          {/* الاحتفال: قصاصات ملوّنة */}
          <Animated.View style={[fill, confettiStyle]} pointerEvents="none">
            <Layer
              s={s}
              extra={
                <>
                  <Ellipse cx={16000} cy={6200} rx={700} ry={700} fill="#F59E0B" />
                  <Ellipse cx={34000} cy={7000} rx={700} ry={700} fill="#EC4899" />
                  <Ellipse cx={20500} cy={4800} rx={600} ry={600} fill="#10B981" />
                  <Ellipse cx={30500} cy={5200} rx={600} ry={600} fill="#6366F1" />
                  <Path d="M25000 4300l1200 1500M14800 9000l1500 800M35400 11000l-1500 800" stroke="#F59E0B" strokeWidth={600} strokeLinecap="round" />
                </>
              }
            />
          </Animated.View>
          {/* اليدان: تدور حول مركزها، وتُقلب حسب الوضعية */}
          <Animated.View style={[handBox(HAND_L, HAND_L_D), handLStyle]} pointerEvents="none">
            <Layer items={SKULL.handL} s={s} box={HAND_L} flip={flip} inline />
          </Animated.View>
          <Animated.View style={[handBox(HAND_R, HAND_R_D), handRStyle]} pointerEvents="none">
            <Layer items={SKULL.handR} s={s} box={HAND_R} flip={flip} inline />
          </Animated.View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

export const Skull = memo(SkullImpl);
