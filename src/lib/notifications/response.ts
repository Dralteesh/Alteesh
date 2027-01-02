import * as Notifications from "expo-notifications";
import { FARD } from "@/lib/islamic/prayer";
import { usePrayerLog, type FardKey } from "@/store/prayer/usePrayerLog";
import { ACTION_DONE, ACTION_SNOOZE, SNOOZE_MIN } from "./core";
import { refreshPrayerSchedule } from "./sync";

// ───────────────────────── الاستجابة لأزرار الإشعار ─────────────────────────

const handledResponses = new Set<string>();

/**
 * يعالج ضغطة على إشعار صلاة. يعيد true إن كان الإشعار إشعار صلاة.
 * «صليت»: يسجّل ويلغي بقية تكرارات تلك الصلاة. «ذكّرني»: يؤجّل السلسلة 10 دقائق.
 */
export async function handlePrayerResponse(response: Notifications.NotificationResponse): Promise<boolean> {
  const data = response.notification.request.content.data as { prayer?: string; iso?: string } | undefined;
  if (!data?.prayer || !data.iso || data.prayer === "sunrise") return false;
  const key = data.prayer as FardKey;
  if (!FARD.includes(key)) return false;
  if ((data as { test?: boolean }).test) {
    // إشعار تجريبي: لا يمسّ سجل الصلاة الحقيقي
    await Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(() => {});
    return true;
  }

  const stamp = `${response.notification.request.identifier}|${response.actionIdentifier}|${response.notification.date}`;
  if (handledResponses.has(stamp)) return true; // الإقلاع البارد قد يعيد آخر استجابة
  handledResponses.add(stamp);

  const log = usePrayerLog.getState();
  if (response.actionIdentifier === ACTION_DONE) {
    log.markDone(data.iso, key);
    await Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(() => {});
    await refreshPrayerSchedule();
  } else if (response.actionIdentifier === ACTION_SNOOZE) {
    log.setSnooze(data.iso, key, Date.now() + SNOOZE_MIN * 60000);
    await Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(() => {});
    await refreshPrayerSchedule();
  }
  return true;
}

/** الضغط على تنبيه عيادة: وجهة التنقّل (ملف المريض أو تبويب المالية)، أو null. */
export function clinicResponseRoute(response: Notifications.NotificationResponse) {
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const data = response.notification.request.content.data as { patientId?: string; clinicTab?: string } | undefined;
  if (!data?.patientId && !data?.clinicTab) return null;
  const stamp = `${response.notification.request.identifier}|${response.notification.date}`;
  if (handledResponses.has(stamp)) return null;
  handledResponses.add(stamp);
  return data.patientId
    ? { pathname: "/clinic/patient/[id]" as const, params: { id: data.patientId } }
    : { pathname: "/clinic" as const, params: { tab: data.clinicTab! } };
}
