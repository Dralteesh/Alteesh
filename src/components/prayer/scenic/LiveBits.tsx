import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import { useNow } from "@/hooks/schedule/useNow";
import { fmtCountdown } from "@/lib/common/dates";
import type { nextPrayer } from "@/lib/islamic/prayer";

export type NextT = ReturnType<typeof nextPrayer>;

/** العدّاد بالثانية (ساعته الخاصة) */
export function LiveCountdown({ next, color, size = 20 }: { next: NextT; color: string; size?: number }) {
  const now = useNow(1000);
  const remaining = Math.max(0, next.time.getTime() - now.getTime());
  return (
    <Text w="bold" style={{ color, fontSize: size, lineHeight: size + 10, fontVariant: ["tabular-nums"] }}>
      {fmtCountdown(remaining)}
    </Text>
  );
}

/** شريط تقدّم الوقت نحو الصلاة القادمة (يتحرك كل ثانية) */
export function LiveBar({ next, color, track }: { next: NextT; color: string; track: string }) {
  const now = useNow(1000);
  const remaining = next.time.getTime() - now.getTime();
  const span = next.time.getTime() - next.previous.getTime();
  const progress = Math.min(1, Math.max(0, 1 - remaining / span));
  return (
    <View style={{ height: 5, borderRadius: 3, backgroundColor: track, overflow: "hidden", marginTop: 10 }}>
      <View style={{ width: `${progress * 100}%`, height: 5, borderRadius: 3, backgroundColor: color }} />
    </View>
  );
}

/** مفتاح تنبيه أخضر كالمرجع الليلي */
export function Toggle({ on, onPress }: { on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel="تنبيه الصلاة القادمة" accessibilityRole="switch" accessibilityState={{ checked: on }}>
      <View style={{ width: 52, height: 30, borderRadius: 15, backgroundColor: on ? "#34C759" : "rgba(255,255,255,0.28)" }}>
        <View
          style={{
            position: "absolute",
            top: 3,
            ...(on ? { end: 3 } : { start: 3 }),
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: Clr.surface,
          }}
        />
      </View>
    </Pressable>
  );
}
