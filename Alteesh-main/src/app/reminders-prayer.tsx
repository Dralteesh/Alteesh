import { Redirect, useLocalSearchParams } from "expo-router";

/** تحويل مؤقت (E1): التذكيرات والأذكار صارت قسمًا في إعدادات الصلاة (?only=dhikr للأذكار وحدها) */
export default function PrayerRemindersRedirect() {
  const { only } = useLocalSearchParams<{ only?: string }>();
  return <Redirect href={only === "dhikr" ? "/prayer-settings?s=dhikr" : "/prayer-settings?s=reminders"} />;
}
