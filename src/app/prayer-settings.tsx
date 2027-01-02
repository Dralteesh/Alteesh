import { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Chip } from "@/components/ui/Chip";
import { Screen } from "@/components/ui/Screen";
import { Clr } from "@/design/ui";
import { MosqueBody } from "@/components/prayer/settings/MosqueBody";
import { PrayerCalcBody } from "@/components/prayer/settings/PrayerCalcBody";
import { PrayerLocationBody } from "@/components/prayer/settings/PrayerLocationBody";
import { PrayerRemindersBody } from "@/components/prayer/settings/PrayerRemindersBody";
import { CITY } from "@/lib/islamic/prayer";
import { useSettings } from "@/store/settings/useSettings";

/** أقسام الصفحة؛ المفتاح هو قيمة ‎?s=‎ في الرابط (dhikr: التذكيرات بالأذكار وحدها) */
export const PRAYER_SECTIONS = [
  { key: "location", label: "الموقع" },
  { key: "calc", label: "الحساب" },
  { key: "mosque", label: "المسجد" },
  { key: "reminders", label: "التذكيرات" },
] as const;
type SectionKey = (typeof PRAYER_SECTIONS)[number]["key"];

const toKey = (v?: string): SectionKey => (v === "dhikr" ? "reminders" : PRAYER_SECTIONS.some((x) => x.key === v) ? (v as SectionKey) : "location");

/** إعدادات الصلاة كلها في صفحة واحدة بأقسام: الموقع، الحساب، المسجد، التذكيرات والأذكار */
export default function PrayerSettingsScreen() {
  const { s: param } = useLocalSearchParams<{ s?: string }>();
  const city = useSettings((s) => s.location?.name) ?? CITY.name;
  const [sec, setSec] = useState<SectionKey>(toKey(param));
  useEffect(() => setSec(toKey(param)), [param]);
  const dhikrOnly = param === "dhikr" && sec === "reminders";

  return (
    <Screen title={`إعدادات الصلاة • ${city}`} back>
      <View className="flex-row flex-wrap gap-2 mb-3">
        {PRAYER_SECTIONS.map((x) => (
          <Chip key={x.key} label={x.label} selected={sec === x.key} color={Clr.good} onPress={() => setSec(x.key)} />
        ))}
      </View>
      {sec === "location" ? <PrayerLocationBody /> : null}
      {sec === "calc" ? <PrayerCalcBody /> : null}
      {sec === "mosque" ? <MosqueBody /> : null}
      {sec === "reminders" ? <PrayerRemindersBody dhikrOnly={dhikrOnly} /> : null}
    </Screen>
  );
}
