import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AlarmDefaultsCard } from "@/components/alarm/AlarmDefaultsCard";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { DAYS } from "@/constants/arabic";
import { type AlarmItem } from "@/types";
import { RED, INK, MUTED } from "./theme";
import { s } from "./styles";
import { SectionTitle } from "./SectionTitle";
import { WeekStrip } from "./WeekStrip";
import { NextWakeupCard } from "./NextWakeupCard";
import type { Dispatch, SetStateAction } from "react";
import { LAUNCH_HIDDEN } from "@/lib/launchHidden";

type Props = {
  supported: boolean;
  permOk: boolean | null;
  alarms: AlarmItem[];
  selDay: number | null;
  setSelDay: Dispatch<SetStateAction<number | null>>;
  shown: AlarmItem[];
  weekDates: string[];
  counts: Record<number, number>;
  now: Date;
  next: { alarm: AlarmItem; at: Date } | null;
  openEdit: (id: string, date?: string) => void;
};

export function AlarmsHeader({ supported, permOk, alarms, selDay, setSelDay, shown, weekDates, counts, now, next, openEdit }: Props) {
  const router = useRouter();
  return (
    <View style={{ gap: 12, marginBottom: 12 }}>
      {!LAUNCH_HIDDEN.sleep && (
      <Pressable onPress={() => router.push("/sleep")} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: Clr.navy, borderRadius: 20, padding: 14 }}>
        <Ionicons name="moon" size={22} color="#A5B4FC" />
        <Text w="bold" style={{ color: "#fff", flex: 1 }}>
          النوم والصحة: سجل نومك وأفضل وقت للنوم
        </Text>
        <Ionicons name="chevron-back" size={18} color="#fff" />
      </Pressable>
      )}
      <AlarmDefaultsCard />
      {!supported ? (
        <Card className="bg-amber-50 border-amber-200">
          <View className="flex-row gap-3">
            <Ionicons name="warning" size={22} color="#B45309" />
            <View className="flex-1">
              <Text w="bold" className="text-amber-900">
                غير متاح في Expo Go
              </Text>
              <Text className="text-amber-900 text-sm mt-1">
                المنبّه الإجباري وحدة أندرويد أصلية. ابنِ نسخة تطويرية بالأمر npx expo run:android ثم سيعمل. يمكنك
                تجهيز المنبّهات الآن وستُجدول تلقائيًا.
              </Text>
            </View>
          </View>
        </Card>
      ) : permOk === false ? (
        <Card className="bg-red-50 border-red-200">
          <Text w="bold" className="text-red-900">
            الصلاحيات ناقصة
          </Text>
          <Text className="text-red-900 text-sm mt-1">
            فعّل الإشعارات و«المنبّهات والتذكيرات» لتطبيق Dentist Planner من إعدادات الهاتف. وعلى Xiaomi اسمح بالتشغيل
            التلقائي وبدون قيود بطارية.
          </Text>
        </Card>
      ) : null}

      <View style={s.rowBetween}>
        <View style={[s.row, { gap: 8 }]}>
          <Ionicons name="alarm" size={30} color={INK} />
          <Text w="bold" style={{ fontSize: 24, lineHeight: 34, color: INK }}>
            المنبّه
          </Text>
        </View>
        <View style={[s.row, { gap: 10 }]}>
          <Text style={{ fontSize: 12, color: MUTED }}>
            {alarms.filter((a) => a.enabled).length} من {alarms.length} فعّال
          </Text>
          <Pressable
            onPress={() => openEdit("new")}
            accessibilityLabel="إضافة منبّه"
            style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: RED, alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name="add" size={28} color="#fff" />
          </Pressable>
        </View>
      </View>

      <WeekStrip
        counts={counts}
        dates={weekDates}
        todayIndex={now.getDay()}
        selected={selDay}
        onSelect={(d) => setSelDay((cur) => (cur === d ? null : d))}
        onAdd={(date) => openEdit("new", date)}
      />
      {selDay !== null ? (
        <View style={s.rowBetween}>
          <Text w="bold" style={{ fontSize: 13, color: INK }}>
            {DAYS[selDay]} · {shown.length} منبّه
          </Text>
          <Pressable onPress={() => setSelDay(null)} hitSlop={10}>
            <Text w="bold" style={{ fontSize: 12, color: RED }}>
              عرض الكل
            </Text>
          </Pressable>
        </View>
      ) : (
        <Text style={{ fontSize: 11, color: MUTED, textAlign: "center" }}>اضغط يومًا لعرض منبّهاته · اضغط مطوّلًا لإضافة منبّه فيه</Text>
      )}

      <SectionTitle text="المنبّه القادم" />
      {next ? (
        <NextWakeupCard alarm={next.alarm} at={next.at} now={now} onPress={() => openEdit(next.alarm.id)} />
      ) : (
        <View style={[s.nextCard, { padding: 24 }]}>
          <Text style={{ color: MUTED, fontSize: 14 }}>لا يوجد منبّه فعّال</Text>
        </View>
      )}
      <View style={{ height: 4 }} />
      <SectionTitle text="كل المنبّهات" />
    </View>
  );
}
