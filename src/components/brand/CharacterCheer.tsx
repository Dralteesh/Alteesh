import { memo, useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useReduceMotion } from "@/hooks/ui/useReduceMotion";
import type { CharacterPartName } from "./CharacterArt";
import { Body, Piece, VB } from "./CharacterWave";

/**
 * الشخصية تحتفل: ذراعاها مرفوعتان وتقفز قفزتين ثم تثبت (تلعب مرة واحدة عند الظهور).
 * مفاصل الذراع اليمنى (R) مقابلة للأيسر (L) في CharacterWave.
 */
const L = { sh: [32500, 29500], el: [35500, 37000], wr: [37100, 43400] } as const;
const R = { sh: [17300, 29500], el: [14400, 37000], wr: [12600, 43400] } as const;

const BODY: CharacterPartName[] = [
  "shoeL", "shoeR", "legLowerL", "legLowerR", "legUpperL", "legUpperR",
  "pelvis", "spine", "torso", "neck", "head",
];

type Arm = { sh: readonly [number, number]; el: readonly [number, number]; wr: readonly [number, number] };

function ArmRig({ a, parts, s, sh, el }: { a: Arm; parts: [CharacterPartName, CharacterPartName, CharacterPartName]; s: number; sh: SharedValue<number>; el: SharedValue<number> }) {
  const shSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${sh.value}deg` }] }));
  const elSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${el.value}deg` }] }));
  const joint = { position: "absolute" as const, width: 2, height: 2 };
  return (
    <Animated.View pointerEvents="none" style={[joint, { left: (a.sh[0] - VB.x) * s - 1, top: (a.sh[1] - VB.y) * s - 1 }, shSt]}>
      <Piece name={parts[0]} at={a.sh} s={s} />
      <Animated.View pointerEvents="none" style={[joint, { left: (a.el[0] - a.sh[0]) * s, top: (a.el[1] - a.sh[1]) * s }, elSt]}>
        <Piece name={parts[1]} at={a.el} s={s} />
        <View pointerEvents="none" style={{ position: "absolute", left: (a.wr[0] - a.el[0]) * s, top: (a.wr[1] - a.el[1]) * s, width: 2, height: 2 }}>
          <Piece name={parts[2]} at={a.wr} s={s} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

export const CharacterCheer = memo(function CharacterCheer({ width }: { width: number }) {
  const reduce = useReduceMotion();
  const s = width / VB.w;
  const h = VB.h * s;
  const shL = useSharedValue(0);
  const elL = useSharedValue(0);
  const shR = useSharedValue(0);
  const elR = useSharedValue(0);
  const jump = useSharedValue(0);

  useEffect(() => {
    const d = reduce ? 0 : 450;
    shL.value = withTiming(-120, { duration: d, easing: Easing.out(Easing.back(1.4)) });
    shR.value = withTiming(120, { duration: d, easing: Easing.out(Easing.back(1.4)) });
    elL.value = withTiming(-46, { duration: d });
    elR.value = withTiming(46, { duration: d });
    if (!reduce) {
      jump.value = withDelay(
        200,
        withSequence(
          withTiming(-h * 0.07, { duration: 180, easing: Easing.out(Easing.quad) }),
          withSpring(0, { damping: 6 }),
          withTiming(-h * 0.05, { duration: 160, easing: Easing.out(Easing.quad) }),
          withSpring(0, { damping: 7 }),
        ),
      );
    }
  }, [reduce, h, shL, elL, shR, elR, jump]);

  const st = useAnimatedStyle(() => ({ transform: [{ translateY: jump.value }] }));
  return (
    <View style={{ width, height: h }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ width, height: h }, st]}>
        <Body w={width} h={h} parts={BODY} />
        <ArmRig a={R} parts={["armUpperR", "armLowerR", "handR"]} s={s} sh={shR} el={elR} />
        <ArmRig a={L} parts={["armUpperL", "armLowerL", "handL"]} s={s} sh={shL} el={elL} />
      </Animated.View>
    </View>
  );
});
