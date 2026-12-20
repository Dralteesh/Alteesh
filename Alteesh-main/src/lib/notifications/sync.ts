import * as Notifications from "expo-notifications";
import { TYPE_META } from "@/constants/shiftTypes";
import { agendaFor, occursOn, type AgendaInput } from "@/lib/agenda";
import { addDays, combine, fmtTime, toISO } from "@/lib/dates";
import { useSettings } from "@/store/useSettings";
import { usePrayerLog } from "@/store/usePrayerLog";
import { useCountdowns } from "@/store/useCountdowns";
import { useClinic } from "@/store/useClinic";
import { useDevice } from "@/store/useDevice";
import { fmtMoney } from "@/lib/format";
import { buildCountdownItems } from "@/lib/countdown/notify";
import type { PrayerKey, Settings, Task } from "@/types";
import { CHANNEL, EVENT_DAYS, MANAGED_PREFIXES, MAX_SCHEDULED, PRAYER_PREFIXES, applyBudget, cancelManaged, enqueue, logScheduleDev, scheduleAll, startsWithAny, whenHydrated, type Planned } from "./core";
import { buildPrayerItems, prayerQuietWindows, quietize } from "./prayerItems";
import { buildClinicWeekly } from "./clinicWeekly";

export type SyncInput = {
  agenda: AgendaInput;
  tasks: Task[];
  settings: Settings;
};

/**
 * يعيد جدولة كل الإشعارات المُدارة: صلاة وأذكار + أحداث (14 يومًا) + مواعيد العيادة + مهام لها موعد.
 * لا يلغي ما لا يديره (مثل الإشعارات التجريبية).
 */
export function syncNotifications(input: SyncInput): Promise<void> {
  return enqueue(() => doSync(input));
}

async function doSync({ agenda, tasks, settings }: SyncInput): Promise<void> {
  const granted = (await Notifications.getPermissionsAsync()).granted;
  if (!granted) return;

  await cancelManaged(MANAGED_PREFIXES);
  const today = toISO(new Date());
  const items: Planned[] = [];

  // --- الصلاة والأذكار ---
  const log = usePrayerLog.getState();
  items.push(...buildPrayerItems(settings, { done: log.done, snoozeUntil: log.snoozeUntil }));

  // --- ذمم متأخرة + تذكير النسخ الاحتياطي (أسبوعيًا) ---
  items.push(...buildClinicWeekly(new Date(), settings.currency));

  // --- الأحداث (دوام/مناوبات/أنشطة) ---
  for (let i = 0; i < EVENT_DAYS; i++) {
    const iso = addDays(today, i);
    for (const e of agenda.events) {
      if (!occursOn(e, iso) || e.reminderMinutes == null) continue;
      const start = combine(iso, e.startTime);
      const at = new Date(start.getTime() - e.reminderMinutes * 60000);
      const lead = e.reminderMinutes > 0 ? `بعد ${e.reminderMinutes} دقيقة` : "الآن";
      items.push({
        id: `event-${e.id}-${iso}`,
        title: e.title,
        body: `${TYPE_META[e.type].label} • يبدأ ${lead} (${fmtTime(e.startTime)})`,
        date: at,
        channel: CHANNEL.events,
      });
    }

    // --- مواعيد العيادة الخاصة ---
    const clinicChannel = useDevice.getState().hideClinicOnLock !== false ? CHANNEL.clinicPrivate : CHANNEL.events;
    for (const it of agendaFor(iso, agenda)) {
      if (it.source !== "appointment") continue;
      if (it.status === "done" || it.status === "no_show") continue;
      const start = combine(iso, it.startTime);
      const at = new Date(start.getTime() - settings.appointmentReminder * 60000);
      // ذمة المريض (جلسات − دفعات): تُضاف لنص التذكير + تنبيه صباح اليوم السابق
      const pid = agenda.appointments.find((a) => a.id === it.refId)?.patientId;
      const cl = useClinic.getState();
      const debt = pid
        ? cl.sessions.filter((x) => x.patientId === pid).reduce((a, x) => a + x.cost, 0) - cl.payments.filter((x) => x.patientId === pid).reduce((a, x) => a + x.amount, 0)
        : 0;
      const debtText = debt > 0 ? ` • عليه ذمة ${fmtMoney(debt, settings.currency)}` : "";
      items.push({
        id: `appt-${it.refId}`,
        title: `موعد: ${it.title}`,
        body: `${it.subtitle ?? ""} • ${fmtTime(it.startTime)}${debtText}`,
        date: at,
        channel: clinicChannel,
      });
      if (debt > 0) {
        items.push({
          id: `debt-${it.refId}`,
          title: `ذمة قبل الموعد: ${it.title}`,
          body: `موعده ${i === 1 ? "غدًا" : iso} الساعة ${fmtTime(it.startTime)} وعليه ${fmtMoney(debt, settings.currency)}`,
          date: combine(addDays(iso, -1), "09:00"),
          channel: clinicChannel,
        });
      }
    }
  }

  // --- مهام لها موعد: تذكير 9 صباحًا ---
  for (const t of tasks) {
    if (t.done || !t.dueDate) continue;
    items.push({
      id: `task-${t.id}`,
      title: "مهمة اليوم",
      body: t.title,
      date: combine(t.dueDate, "09:00"),
      channel: CHANNEL.tasks,
    });
  }

  // --- العدّادات التنازلية: تذكيرات متعددة + لحظة الحدث ---
  items.push(...buildCountdownItems(useCountdowns.getState().items, Date.now(), CHANNEL.countdowns));

  // إشعارات غير مُدارة (التجريبية...) تُحسب من الميزانية أيضًا
  const unmanaged = (await Notifications.getAllScheduledNotificationsAsync()).length;
  const prayerItems = items.filter((p) => startsWithAny(p.id, PRAYER_PREFIXES));
  const otherItems = items.filter((p) => !startsWithAny(p.id, PRAYER_PREFIXES));
  const quiet = quietize(otherItems, prayerQuietWindows(settings, EVENT_DAYS));
  await scheduleAll(applyBudget([...prayerItems, ...quiet], MAX_SCHEDULED - unmanaged));
  await logScheduleDev("بعد التزامن الكامل");
}

/**
 * يجدّد الصلاة والأذكار فقط من المتاجر المحفوظة (دون الأحداث).
 * آمن للاستدعاء من الودجت أو من زر الإشعار والتطبيق لا يملك بيانات الأجندة في الذاكرة.
 */
export function refreshPrayerSchedule(): Promise<void> {
  return enqueue(async () => {
    const granted = (await Notifications.getPermissionsAsync()).granted;
    if (!granted) return;
    await whenHydrated(useSettings);
    await whenHydrated(usePrayerLog);
    const settings = useSettings.getState() as unknown as Settings;
    const log = usePrayerLog.getState();
    const kept = await cancelManaged(PRAYER_PREFIXES);
    const items = buildPrayerItems(settings, { done: log.done, snoozeUntil: log.snoozeUntil });
    await scheduleAll(applyBudget(items, MAX_SCHEDULED - kept));
    await logScheduleDev("تجديد الصلاة والأذكار");
  });
}
