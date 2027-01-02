import { memo, useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useReduceMotion } from "@/hooks/ui/useReduceMotion";
import { CHARACTER_PARTS, type CharacterPartName } from "./CharacterArt";

/**
 * الشخصية واقفة وتلوّح بذراعها (الذراع «L» = يمين الشاشة): كتف ← كوع ← رسغ بدوران متداخل.
 * بقية الجسم ثابت في Svg واحد. إحداثيات المفاصل بوحدات لوحة الرسم الأصلية (51500×72800).
 */
export const VB = { x: 5000, y: 4500, w: 46000, h: 65500 };
const SHOULDER = [32500, 29500] as const;
const ELBOW = [35500, 37000] as const;
const WRIST = [37100, 43400] as const;

/** ترتيب الرسم من الخلف للأمام (بدون الذراع المتحركة) */
const STATIC: CharacterPartName[] = [
  "shoeL", "shoeR", "legLowerL", "legLowerR", "legUpperL", "legUpperR",
  "pelvis", "spine", "torso", "neck", "armUpperR", "armLowerR", "handR", "head",
];

export const Body = memo(function Body({ w, h, parts = STATIC }: { w: number; h: number; parts?: CharacterPartName[] }) {
  return (
    <Svg pointerEvents="none" style={{ position: "absolute", left: 0, top: 0 }} width={w} height={h} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}>
      {parts.map((n) => CHARACTER_PARTS[n].shapes.map(([fill, d], i) => <Path key={n + i} d={d} fill={fill} fillRule="evenodd" />))}
    </Svg>
  );
});

/** قطعة بإحداثيات نسبية لمفصلها (المفصل عند (1,1) داخل View حجمه 2×2) */
export function Piece({ name, at, s }: { name: CharacterPartName; at: readonly number[]; s: number }) {
  const [x0, y0, x1, y1] = CHARACTER_PARTS[name].box;
  return (
    <Svg
      pointerEvents="none"
      style={{ position: "absolute", left: (x0 - at[0]) * s + 1, top: (y0 - at[1]) * s + 1 }}
      width={(x1 - x0) * s}
      height={(y1 - y0) * s}
      viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`}
    >
      {CHARACTER_PARTS[name].shapes.map(([fill, d], i) => (
        <Path key={i} d={d} fill={fill} fillRule="evenodd" />
      ))}
    </Svg>
  );
}

export const CharacterWave = memo(function CharacterWave({ width, wave = true }: { width: number; wave?: boolean }) {
  const reduce = useReduceMotion();
  const s = width / VB.w;
  const h = VB.h * s;
  const sh = useSharedValue(0);
  const el = useSharedValue(0);
  const wr = useSharedValue(0);
  const bob = useSharedValue(0);

  useEffect(() => {
    if (!wave) {
      sh.value = withTiming(0, { duration: 300 });
      el.value = withTiming(0, { duration: 300 });
      wr.value = withTiming(0, { duration: 300 });
      bob.value = 0;
      return;
    }
    sh.value = withTiming(-115, { duration: 500, easing: Easing.out(Easing.back(1.4)) });
    if (reduce) {
      el.value = withTiming(-51, { duration: 300 });
      return;
    }
    el.value = withSequence(
      withTiming(-51, { duration: 500 }),
      withRepeat(withSequence(withTiming(-65, { duration: 280 }), withTiming(-33, { duration: 280 })), -1, true),
    );
    wr.value = withSequence(
      withTiming(0, { duration: 500 }),
      withRepeat(withSequence(withTiming(12, { duration: 280 }), withTiming(-12, { duration: 280 })), -1, true),
    );
    bob.value = withRepeat(withSequence(withTiming(-h * 0.012, { duration: 520 }), withTiming(0, { duration: 520 })), -1, true);
  }, [wave, reduce, h, sh, el, wr, bob]);

  const bobSt = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));
  const shSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${sh.value}deg` }] }));
  const elSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${el.value}deg` }] }));
  const wrSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${wr.value}deg` }] }));
  const joint = { position: "absolute" as const, width: 2, height: 2 };

  return (
    <View style={{ width, height: h }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ width, height: h }, bobSt]}>
        <Body w={width} h={h} />
        <Animated.View pointerEvents="none" style={[joint, { left: (SHOULDER[0] - VB.x) * s - 1, top: (SHOULDER[1] - VB.y) * s - 1 }, shSt]}>
          <Piece name="armUpperL" at={SHOULDER} s={s} />
          <Animated.View pointerEvents="none" style={[joint, { left: (ELBOW[0] - SHOULDER[0]) * s, top: (ELBOW[1] - SHOULDER[1]) * s }, elSt]}>
            <Piece name="armLowerL" at={ELBOW} s={s} />
            <Animated.View pointerEvents="none" style={[joint, { left: (WRIST[0] - ELBOW[0]) * s, top: (WRIST[1] - ELBOW[1]) * s }, wrSt]}>
              <Piece name="handL" at={WRIST} s={s} />
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
});
