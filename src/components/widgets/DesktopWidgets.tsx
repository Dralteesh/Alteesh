// ودجت سطح المكتب لويندوز: ثلاث نوافذ صغيرة مستقلة (ساعة، صلاة، مواعيد تالية). للعرض فقط؛ main.js يرفض أي كتابة منها.
// السحب لتغيير الموضع يتم بخاصية CSS تحقنها main.js على الصفحة كلها (-webkit-app-region)، وموضع كل نافذة يُحفظ هناك.
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PrayerCard } from "@/components/prayer/PrayerCard";
import { Text } from "@/components/ui/Text";
import { useNow } from "@/hooks/schedule/useNow";
import { pad, toISO, fmtDateLong } from "@/lib/common/dates";
import { getLockedNow, onWidgetLocked, type WidgetKind } from "@/lib/desktop/desktopWindows";
import { nextPrayer } from "@/lib/islamic/prayer";
import { pickNextAppointments, WIDGET_APPT_LIMIT } from "@/lib/schedule/widgetAppts";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";

const NAVY = "rgba(15,27,61,.92)";
const CREAM = "#F3EBDD";
const MUTE = "#AFC0DA";
const ROW = "rgba(255,255,255,.08)";

function Panel({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, backgroundColor: NAVY, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 14, justifyContent: "center" }}>{children}</View>;
}

export function ClockWidget() {
  const now = useNow(1000);
  const date = fmtDateLong(toISO(now));
  return (
    <Panel>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View>
          <Text w="bold" style={{ fontSize: 44, lineHeight: 56, color: CREAM, writingDirection: "ltr", fontVariant: ["tabular-nums"] }}>
            {pad(now.getHours())}:{pad(now.getMinutes())}
          </Text>
          <Text style={{ fontSize: 14, color: MUTE, textAlign: "right" }}>{date}</Text>
        </View>
        <Ionicons name="time-outline" size={28} color={MUTE} />
      </View>
    </Panel>
  );
}

export function PrayerWidget() {
  const prayerMethod = useSettings((s) => s.prayerMethod);
  const madhab = useSettings((s) => s.madhab);
  const prayerAdjust = useSettings((s) => s.prayerAdjust);
  useSettings((s) => s.location);
  const now = useNow(1000);
  const minuteKey = Math.floor(now.getTime() / 60000);
  const np = useMemo(
    () => nextPrayer(new Date(), { prayerMethod, madhab, prayerAdjust }),
    // يُعاد الحساب كل دقيقة فقط (كالرئيسية)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [minuteKey, prayerMethod, madhab, prayerAdjust],
  );
  // نفس بطاقة الرئيسية (الجبلية المتحركة أو الكلاسيكية حسب إعداد المستخدم) بلا تفاعل
  return (
    <View style={{ flex: 1, padding: 12 }} pointerEvents="none">
      <PrayerCard compact next={np} now={now} onPress={() => undefined} />
    </View>
  );
}

/** الودجت يعدّ البرنامج مقفلًا حتى يثبت العكس (الأكثر أمانًا) */
function useAppLocked(): boolean {
  const [locked, setLocked] = useState(true);
  useEffect(() => {
    let alive = true;
    void getLockedNow().then((v) => alive && setLocked(v));
    const off = onWidgetLocked((v) => setLocked(v));
    return () => {
      alive = false;
      off();
    };
  }, []);
  return locked;
}

export function ApptsWidget() {
  const locked = useAppLocked();
  const now = useNow(30_000);
  const appointments = useClinic((s) => s.appointments);
  const patients = useClinic((s) => s.patients);
  const rows = useMemo(
    () => (locked ? [] : pickNextAppointments(appointments, patients, now, WIDGET_APPT_LIMIT)),
    [locked, appointments, patients, now],
  );
  return (
    <Panel>
      {locked ? (
        <View style={{ alignItems: "center", gap: 6 }}>
          <Ionicons name="lock-closed-outline" size={26} color={MUTE} />
          <Text style={{ fontSize: 14, color: MUTE, textAlign: "center" }}>البرنامج مقفل: المواعيد مخفية</Text>
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 13, color: MUTE, textAlign: "right", marginBottom: 2 }}>المواعيد التالية • {toISO(now)}</Text>
          {rows.length === 0 ? (
            <Text style={{ fontSize: 15, color: CREAM, textAlign: "center", paddingVertical: 18 }}>لا مواعيد متبقية اليوم</Text>
          ) : (
            rows.map((r) => (
              <View key={r.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: ROW, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 }}>
                <Text numberOfLines={1} style={{ flex: 1, fontSize: 15, color: CREAM, textAlign: "right" }}>{r.name}</Text>
                <Text style={{ fontSize: 14, color: MUTE, writingDirection: "ltr", marginStart: 10 }}>{r.time}</Text>
              </View>
            ))
          )}
        </View>
      )}
    </Panel>
  );
}

export function WidgetBody({ kind }: { kind: WidgetKind }) {
  if (kind === "clock") return <ClockWidget />;
  if (kind === "prayer") return <PrayerWidget />;
  return <ApptsWidget />;
}
