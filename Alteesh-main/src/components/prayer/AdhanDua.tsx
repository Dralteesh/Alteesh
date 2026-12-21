import { View, type ViewStyle } from "react-native";
import { CharacterDua } from "@/components/brand/CharacterDua";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";
import type { PrayerKey } from "@/types";

const WINDOW_MS = 10 * 60 * 1000;

/** هل نحن في أول 10 دقائق بعد أذان صلاة؟ (الشروق ليس أذانًا: القادمة «الظهر» تعني أن السابقة الشروق) */
export function inAdhanWindow(next: { key: PrayerKey; previous: Date }, now: Date): boolean {
  if (next.key === "dhuhr") return false;
  const dt = now.getTime() - next.previous.getTime();
  return dt >= 0 && dt < WINDOW_MS;
}

/** الشخصية تدعو بعد الأذان مباشرة: في زاوية بطاقة الصلاة، أو (بـ`style`) تحت ترويسة شاشة الصلاة الكاملة */
export function AdhanDua({ compact, style, width }: { compact?: boolean; style?: ViewStyle; width?: number }) {
  if (!SHOW_MASCOTS) return null;
  return (
    <View pointerEvents="none" style={[{ position: "absolute", end: 10, top: 8 }, style]}>
      <CharacterDua width={width ?? (compact ? 44 : 54)} />
    </View>
  );
}
