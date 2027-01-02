import { memo, useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, type SharedValue, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useReduceMotion } from "@/hooks/ui/useReduceMotion";
import type { CharacterPartName } from "./CharacterArt";
import { Body, Piece, VB } from "./CharacterWave";

/**
 * الشخصية ترفع يديها للدعاء (بعد الأذان): الذراعان تنثنيان من الكوع فيرتفع الساعدان أمام الصدر.
 * تعيد استعمال Body وPiece من CharacterWave. الذراع R (يسار الشاشة) تُحرَّك هنا أيضًا فلا تدخل في الجسم الثابت.
 * الزوايا (كتف/كوع/رسغ) تقديرية من رسم اللوحة 51500×72800؛ عدّلها بصريًا عند الحاجة.
 * `active=false` تعيد الذراعين للأسفل. «تقليل الحركة»: تثبيت الوضعية بلا حركة.
 */
type Joint = readonly [number, number];
const L = { shoulder: [32500, 29500], elbow: [35500, 37000], wrist: [37100, 43400] } as const satisfies Record<string, Joint>;
const R = { shoulder: [17300, 29500], elbow: [14400, 37000], wrist: [12600, 43400] } as const satisfies Record<string, Joint>;

// وضعية الدعاء (مضبوطة بصريًا من character-preview.html): العلامة تعكس اتجاه الدوران بين الذراعين
const POSE = { sh: 29, el: 180, wr: 40 };

/** الجسم دون الذراعين المتحركتين (L وR) */
const STATIC: CharacterPartName[] = [
  "shoeL", "shoeR", "legLowerL", "legLowerR", "legUpperL", "legUpperR",
  "pelvis", "spine", "torso", "neck", "head",
];

type ArmProps = {
  side: "L" | "R";
  s: number;
  sh: SharedValue<number>;
  el: SharedValue<number>;
  wr: SharedValue<number>;
};

function Arm({ side, s, sh, el, wr }: ArmProps) {
  const J = side === "L" ? L : R;
  const k = side === "L" ? -1 : 1; // L يدور بالسالب (للأعلى والخارج)، R بالموجب
  const shSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${k * sh.value}deg` }] }));
  const elSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${k * el.value}deg` }] }));
  const wrSt = useAnimatedStyle(() => ({ transform: [{ rotate: `${k * wr.value}deg` }] }));
  const joint = { position: "absolute" as const, width: 2, height: 2 };
  const upper: CharacterPartName = side === "L" ? "armUpperL" : "armUpperR";
  const lower: CharacterPartName = side === "L" ? "armLowerL" : "armLowerR";
  const hand: CharacterPartName = side === "L" ? "handL" : "handR";
  return (
    <Animated.View pointerEvents="none" style={[joint, { left: (J.shoulder[0] - VB.x) * s - 1, top: (J.shoulder[1] - VB.y) * s - 1 }, shSt]}>
      <Piece name={upper} at={J.shoulder} s={s} />
      <Animated.View pointerEvents="none" style={[joint, { left: (J.elbow[0] - J.shoulder[0]) * s, top: (J.elbow[1] - J.shoulder[1]) * s }, elSt]}>
        <Piece name={lower} at={J.elbow} s={s} />
        <Animated.View pointerEvents="none" style={[joint, { left: (J.wrist[0] - J.elbow[0]) * s, top: (J.wrist[1] - J.elbow[1]) * s }, wrSt]}>
          <Piece name={hand} at={J.wrist} s={s} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

export const CharacterDua = memo(function CharacterDua({ width, active = true }: { width: number; active?: boolean }) {
  const reduce = useReduceMotion();
  const s = width / VB.w;
  const h = VB.h * s;
  const sh = useSharedValue(0);
  const el = useSharedValue(0);
  const wr = useSharedValue(0);

  useEffect(() => {
    const d = reduce ? 0 : 650;
    const ease = { duration: d, easing: Easing.out(Easing.cubic) };
    sh.value = withTiming(active ? POSE.sh : 0, ease);
    el.value = withTiming(active ? POSE.el : 0, ease);
    if (active && !reduce) {
      // رفع اليدين ثم اهتزاز خفيف في الرسغين (أربع دورات فقط، توفيرًا للبطارية)
      wr.value = withSequence(withTiming(POSE.wr, ease), withRepeat(withSequence(withTiming(POSE.wr + 5, { duration: 700 }), withTiming(POSE.wr - 5, { duration: 700 })), 4, true), withTiming(POSE.wr, { duration: 300 }));
    } else {
      wr.value = withTiming(active ? POSE.wr : 0, ease);
    }
  }, [active, reduce, sh, el, wr]);

  return (
    <View style={{ width, height: h }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Body w={width} h={h} parts={STATIC} />
      <Arm side="R" s={s} sh={sh} el={el} wr={wr} />
      <Arm side="L" s={s} sh={sh} el={el} wr={wr} />
    </View>
  );
});
