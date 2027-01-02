import { Clr } from "@/design/ui";
import { useMemo } from "react";
import { useNow } from "@/hooks/schedule/useNow";
import { View } from "react-native";
import { BottomScrim, PrayerScene, SkyGradient } from "@/components/prayer/PrayerScene2";
import { AdhanDua, inAdhanWindow } from "@/components/prayer/AdhanDua";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { PRAYER_THEMES_2, skyKey2 } from "@/constants/prayerThemes2";
import { fmtCountdown, fmtTimeDate } from "@/lib/common/dates";
import { CITY, PRAYER_LABELS } from "@/lib/islamic/prayer";
import { useSettings } from "@/store/settings/useSettings";
import type { PrayerKey } from "@/types";

type Props = {
  next: { key: PrayerKey; time: Date; previous: Date };
  /** اختياري: البطاقة تملك ساعتها الخاصة (كل ثانية) */
  now?: Date;
  onPress: () => void;
  onLongPress?: () => void;
  /** نصف العرض بجانب بطاقة الطقس */
  compact?: boolean;
};

/** بطاقة الصلاة القادمة في شاشة اليوم: نفس مشهد الجبال والسماء في شاشة الصلاة بمقياس مصغّر */
export function PrayerCardScenic({ next, onPress, onLongPress, compact }: Props) {
  const now = useNow(1000);
  const prayerMethod = useSettings((s) => s.prayerMethod);
  const madhab = useSettings((s) => s.madhab);
  useSettings((s) => s.location); // إعادة الرسم عند تغيّر الموقع
  const prayerAdjust = useSettings((s) => s.prayerAdjust);

  const minuteKey = Math.floor(now.getTime() / 60000);
  const sky = useMemo(
    () => skyKey2(new Date(), { prayerMethod, madhab, prayerAdjust }, next.key),
    // يُعاد الحساب كل دقيقة فقط
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [minuteKey, prayerMethod, madhab, prayerAdjust, next.key],
  );
  const t = PRAYER_THEMES_2[sky];

  const remaining = Math.max(0, next.time.getTime() - now.getTime());
  const span = next.time.getTime() - next.previous.getTime();
  const progress = Math.min(1, Math.max(0, 1 - remaining / span));

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      containerClassName={compact ? "flex-1" : "mb-4"}
      className="rounded-[28px] overflow-hidden"
      style={{ height: 176 }}
    >
      <SkyGradient colors={t.sky} />
      <View pointerEvents="none" style={{ position: "absolute", start: 0, end: 0, top: 0, bottom: 0 }}>
        <PrayerScene sky={sky} variant="card" />
      </View>
      {/* تعتيم سفلي بلون الأرضية ليظهر النص الأبيض فوق الجبال */}
      <View pointerEvents="none" style={{ position: "absolute", start: 0, end: 0, bottom: 0, height: 112 }}>
        <BottomScrim color={t.ground} />
      </View>

      {inAdhanWindow(next, now) ? <AdhanDua compact={compact} /> : null}
      <View style={{ position: "absolute", start: 18, end: 18, bottom: 18 }}>
        <Text className="text-white text-[11px]" style={{ opacity: 0.85 }} numberOfLines={1}>
          الصلاة القادمة • {CITY.name}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          <Text w="bold" className="text-white" style={{ fontSize: 26, lineHeight: 38 }}>
            {PRAYER_LABELS[next.key]}
          </Text>
          <Text className="text-white text-xs" style={{ opacity: 0.85 }}>
            {fmtTimeDate(next.time)}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
          <Text className="text-white text-[11px]" style={{ opacity: 0.85 }}>
            المتبقي
          </Text>
          <Text w="bold" className="text-white text-lg" style={{ fontVariant: ["tabular-nums"] }}>
            {fmtCountdown(remaining)}
          </Text>
        </View>
        <View
          style={{
            height: 5,
            borderRadius: 3,
            marginTop: 8,
            backgroundColor: "rgba(255,255,255,0.22)",
            overflow: "hidden",
          }}
        >
          <View style={{ width: `${progress * 100}%`, height: 5, borderRadius: 3, backgroundColor: t.night ? "#8FBBFF" : Clr.surface }} />
        </View>
      </View>
    </PressableScale>
  );
}
