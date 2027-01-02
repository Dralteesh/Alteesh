import { Clr } from "@/design/ui";
import { useEffect } from "react";
import { View, type DimensionValue } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useReduceMotion } from "@/hooks/ui/useReduceMotion";

/** كتلة رمادية نابضة تحلّ محل المحتوى أثناء التحميل (تتوقف عند تفعيل «تقليل الحركة») */
export function Skeleton({ w = "100%", h = 14, r = 8 }: { w?: DimensionValue; h?: number; r?: number }) {
  const reduce = useReduceMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (reduce) {
      o.value = 0.6;
      return;
    }
    o.value = withRepeat(withTiming(0.45, { duration: 800 }), -1, true);
  }, [reduce, o]);
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: Clr.line3 }, st]} />;
}

/** هيكل بطاقة قائمة: أيقونة + سطران */
export function SkeletonRow() {
  return (
    <View className="flex-row items-center gap-3 bg-surface border border-line rounded-2xl p-3 mb-2" accessibilityLabel="جارٍ التحميل">
      <Skeleton w={44} h={44} r={14} />
      <View style={{ flex: 1, gap: 8 }}>
        <Skeleton w="60%" h={14} />
        <Skeleton w="35%" h={11} />
      </View>
    </View>
  );
}

export function SkeletonList({ count = 4 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonRow key={i} />
      ))}
    </View>
  );
}
