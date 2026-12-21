import { useEffect, useMemo, useState } from "react";
import { Alert, FlatList, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { WEEK_ORDER } from "@/constants/arabic";
import { useNow } from "@/hooks/useNow";
import { alarmSupported, ensureAlarmPermissions, nextAlarmFire, scheduleTestAlarm } from "@/lib/alarm";
import { addDays, toISO } from "@/lib/dates";
import { useAlarms } from "@/store/useAlarms";
import { useOnFabRequest } from "@/store/useFabRequest";
import type { AlarmItem } from "@/types";
import { screenBg } from "@/lib/ui";
import { MUTED } from "@/components/alarm/list/theme";
import { AlarmsHeader } from "@/components/alarm/list/AlarmsHeader";
import { AlarmRow } from "@/components/alarm/list/AlarmRow";
import { FadeBottom } from "@/components/alarm/list/FadeBottom";
import { s } from "@/components/alarm/list/styles";
import { nextOnceDate } from "@/components/alarm/list/alarmText";

export default function AlarmsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // الوضع الأفقي: الشاشة قصيرة، فنصغّر التلاشي السفلي ونقرّب الزر العائم ونحترم النتوء
  const { width: winW, height: winH } = useWindowDimensions();
  const land = winW > winH;
  const side = Math.max(insets.left, insets.right);
  const alarms = useAlarms((s) => s.alarms);
  const updateAlarm = useAlarms((s) => s.updateAlarm);
  const toggleAlarm = useAlarms((s) => s.toggleAlarm);

  const now = useNow(30000);
  const supported = alarmSupported();
  const [permOk, setPermOk] = useState<boolean | null>(null);
  useEffect(() => {
    if (supported) ensureAlarmPermissions().then(setPermOk);
  }, [supported]);

  const openEdit = (id: string, date?: string) =>
    router.push({ pathname: "/alarm/[id]", params: date ? { id, date } : { id } });
  // الضغط المطوّل على الزر العائم = منبّه جديد
  useOnFabRequest("alarms", () => openEdit("new"));

  // اليوم المحدّد في شريط الأسبوع (null = عرض الكل)
  const [selDay, setSelDay] = useState<number | null>(null);
  const todayISO = toISO(now);
  const weekDates = useMemo(() => {
    const off = (now.getDay() - WEEK_ORDER[0] + 7) % 7;
    return WEEK_ORDER.map((_, i) => addDays(todayISO, i - off));
  }, [todayISO, now]);
  const runsOn = (a: AlarmItem, d: number, date: string) =>
    a.days.length > 0 ? a.days.includes(d) : a.onceDate === date;
  const counts = useMemo(() => {
    const m: Record<number, number> = {};
    WEEK_ORDER.forEach((d, i) => {
      m[d] = alarms.filter((a) => a.enabled && runsOn(a, d, weekDates[i])).length;
    });
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alarms, weekDates]);
  const selIndex = selDay === null ? -1 : WEEK_ORDER.indexOf(selDay);
  const shown = useMemo(
    () => (selDay === null ? alarms : alarms.filter((a) => runsOn(a, selDay, weekDates[selIndex]))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [alarms, selDay, weekDates],
  );

  // أقرب منبّه فعّال مع موعد رنينه
  const next = useMemo(() => {
    let best: { alarm: AlarmItem; at: Date } | null = null;
    for (const a of alarms) {
      const f = nextAlarmFire([a], now);
      if (f && (!best || f.at < best.at)) best = { alarm: a, at: f.at };
    }
    return best;
  }, [alarms, now]);

  const test = async () => {
    const ok = await scheduleTestAlarm();
    Alert.alert(
      ok ? "تمت الجدولة" : "غير متاح",
      ok ? "سيرنّ المنبّه التجريبي بعد دقيقة. أغلق الشاشة لتجربة شاشة القفل." : "المنبّه يحتاج Development Build.",
    );
  };

  const onToggle = (a: AlarmItem) => {
    if (!a.enabled && a.days.length === 0) updateAlarm(a.id, { onceDate: nextOnceDate(a.time) });
    toggleAlarm(a.id);
  };

  const header = (
    <AlarmsHeader
      supported={supported}
      permOk={permOk}
      alarms={alarms}
      selDay={selDay}
      setSelDay={setSelDay}
      shown={shown}
      weekDates={weekDates}
      counts={counts}
      now={now}
      next={next}
      openEdit={openEdit}
    />
  );

  return (
    <View style={[s.root, { backgroundColor: screenBg() }]}>
      <FlatList keyboardShouldPersistTaps="handled"
        data={shown}
        keyExtractor={(a) => a.id}
        style={{ paddingTop: insets.top }}
        contentContainerStyle={{ paddingHorizontal: 20 + side, paddingTop: 12, paddingBottom: land ? 120 : 220, gap: 12, ...(land ? { maxWidth: 760, width: "100%", alignSelf: "center" } : null) }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          selDay !== null ? (
            <View style={{ gap: 10, paddingVertical: 12 }}>
              <Text style={{ color: MUTED, textAlign: "center" }}>لا منبّهات في هذا اليوم.</Text>
              <Button label="إضافة منبّه لهذا اليوم" icon="add-circle-outline" variant="outline" onPress={() => openEdit("new", weekDates[selIndex])} />
            </View>
          ) : (
            <Text style={{ color: MUTED, textAlign: "center", paddingVertical: 12 }}>
              لا منبّهات. اضغط + لإضافة منبّه، أو اربط منبّهًا بأي مناوبة من شاشة الحدث.
            </Text>
          )
        }
        ListFooterComponent={
          <View style={{ marginTop: 4 }}>
            <Button label="تجربة منبّه بعد دقيقة" icon="play-circle-outline" variant="outline" onPress={test} />
          </View>
        }
        renderItem={({ item }) => (
          <AlarmRow alarm={item} onToggle={() => onToggle(item)} onPress={() => openEdit(item.id)} />
        )}
      />

      {/* تلاشي أسفل القائمة تحت الزر العائم */}
      <FadeBottom land={land} />
    </View>
  );
}
