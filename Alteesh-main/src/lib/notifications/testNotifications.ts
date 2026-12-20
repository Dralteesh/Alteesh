import * as Notifications from "expo-notifications";
import { CHANNEL, PRAYER_CATEGORY } from "./core";

// ───────────────────────── إشعارات تجريبية ─────────────────────────

/** إشعار تجريبي بعد ثوانٍ، لاختبار الوصول إلى الساعة */
export async function sendTestNotification(seconds = 5): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Dentist Planner",
      body: "إشعار تجريبي — إن وصل إلى ساعتك فالإعداد سليم ✅",
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL.events,
    },
  });
}

/** أذان تجريبي بعد ثوانٍ على قناة الأذان نفسها (لاختبار الصوت دون انتظار الوقت) */
export async function sendTestAdhan(seconds = 5): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: "test-adhan",
    content: {
      title: "تجربة الأذان",
      body: "إن سمعت الأذان فالإعداد سليم ✅",
      sound: "adhan.mp3",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL.adhan,
    },
  });
}

/** معرّف خارج البادئات المُدارة فلا يلغيه التزامن قبل وصوله */
export async function sendTestDhikr(text: string, seconds = 5): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: { title: "ذِكر", body: text, sound: false },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL.dhikr,
    },
  });
}

/** تذكير صلاة تجريبي بزري «صليت» و«ذكّرني» (لاختبار الأزرار والتطبيق مغلق) */
export async function sendTestPrayerReminder(seconds = 5): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "تجربة: لم تُقم صلاة الظهر بعد",
      body: "جرّب زر «صليت» أو «ذكّرني» وأنت مغلق التطبيق",
      sound: true,
      categoryIdentifier: PRAYER_CATEGORY,
      // صلاة وهمية بتاريخ قديم حتى لا تؤثر على سجل اليوم الحقيقي
      data: { prayer: "dhuhr", iso: "1970-01-01", test: true },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL.prayerRepeat,
    },
  });
}
