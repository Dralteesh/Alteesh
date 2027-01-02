import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useRef } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import type { PrayerTheme2 } from "@/constants/prayerThemes2";
import { addDays, fmtDateFull, todayISO } from "@/lib/common/dates";
import { PRAYER_ORDER, type nextPrayer } from "@/lib/islamic/prayer";
import { usePrayerLog, type FardKey } from "@/store/prayer/usePrayerLog";
import { useSettings } from "@/store/settings/useSettings";
import type { PrayerKey } from "@/types";
import { MUTED, ROW_H } from "./constants";
import { PrayerRow } from "./PrayerRow";

type Props = {
  iso: string;
  setIso: (iso: string) => void;
  isToday: boolean;
  times: Record<PrayerKey, Date>;
  next: ReturnType<typeof nextPrayer>;
  now: Date;
  theme: PrayerTheme2;
  land: boolean;
};

/** محتوى اللوح السفلي: ترويسة اليوم وقائمة الصلوات والتذييل */
export function PrayerPanel({ iso, setIso, isToday, times, next, now, theme, land }: Props) {
  const router = useRouter();
  const prayerNotify = useSettings((s) => s.prayerNotify);
  const mosque = useSettings((s) => s.mosque);
  const toggleNotify = useSettings((s) => s.toggleNotify);
  const doneLog = usePrayerLog((s) => s.done);
  const markDone = usePrayerLog((s) => s.markDone);
  const unmark = usePrayerLog((s) => s.unmark);

  // اللوح يفتح على الصلاة القادمة (صف قبلها ظاهر)
  const listRef = useRef<ScrollView>(null);
  const nextIdx = isToday ? PRAYER_ORDER.indexOf(next.key) : 0;
  useEffect(() => {
    listRef.current?.scrollTo({ y: Math.max(0, (nextIdx - 1) * ROW_H), animated: false });
  }, [nextIdx, iso]);

  const nextAccent = theme.night ? "#8FBBFF" : theme.accent;

  const rows = PRAYER_ORDER.map((k, i) => {
    const isNext = isToday && next.key === k && next.time.getTime() === times[k].getTime();
    const fard = k !== "sunrise";
    const prayed = fard && !!doneLog[iso]?.[k as FardKey];
    const past = iso < todayISO() || (isToday && times[k].getTime() < now.getTime());
    return (
      <PrayerRow
        key={k}
        k={k}
        index={i}
        time={times[k]}
        theme={theme}
        isNext={isNext}
        prayed={prayed}
        past={past}
        fard={fard}
        notifyOn={prayerNotify[k]}
        iqama={mosque?.iqama[k] as number | undefined}
        nextAccent={nextAccent}
        onTogglePrayed={() => (prayed ? unmark(iso, k as FardKey) : markDone(iso, k as FardKey))}
        onToggleNotify={() => toggleNotify(k)}
      />
    );
  });

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
        <View style={{ flex: 1 }}>
          <Text w="bold" style={{ color: Clr.white, fontSize: 18, lineHeight: 26 }}>
            الصلوات
          </Text>
          <Pressable onPress={() => setIso(todayISO())}>
            <Text style={{ color: MUTED, fontSize: 11 }}>
              {fmtDateFull(iso)}
              {!isToday ? "  •  العودة لليوم" : ""}
            </Text>
          </Pressable>
        </View>
        <Pressable
          hitSlop={8}
          onPress={() => setIso(addDays(iso, -1))}
          accessibilityLabel="اليوم السابق"
          style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.1)" }}
        >
          <Ionicons name="chevron-forward" size={16} color={Clr.white} />
        </Pressable>
        <Pressable
          hitSlop={8}
          onPress={() => setIso(addDays(iso, 1))}
          accessibilityLabel="اليوم التالي"
          style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.1)", marginStart: 6 }}
        >
          <Ionicons name="chevron-back" size={16} color={Clr.white} />
        </Pressable>
        <Pressable
          onPress={() => router.push("/prayer-settings?s=reminders" as never)}
          accessibilityLabel="تذكيرات الصلاة"
          style={{ width: 46, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: theme.accent, marginStart: 10 }}
        >
          <Ionicons name="add" size={20} color={Clr.white} />
        </Pressable>
      </View>

      <ScrollView
        ref={listRef}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={land ? { flex: 1 } : { maxHeight: Math.round(ROW_H * 3.4) }}
        contentContainerStyle={{ paddingBottom: 4 }}
      >
        {rows}
      </ScrollView>

      <Text w="semi" className="text-center mt-1" style={{ color: MUTED, fontSize: 11 }} onPress={() => router.push("/prayer-settings" as never)}>
        قارن الأوقات بمسجدك، وعدّل طريقة الحساب من إعدادات الصلاة
      </Text>
    </>
  );
}
