import * as Notifications from "expo-notifications";

export const CHANNEL = {
  events: "events",
  /** تذكيرات العيادة (أسماء المرضى والذمم): محتواها مخفي على شاشة القفل. رؤية القناة لا تتغيّر بعد إنشائها فهي قناة مستقلة */
  clinicPrivate: "clinic_private",
  prayer: "prayer",
  tasks: "tasks",
  prayerBefore: "prayer_before",
  prayerRepeat: "prayer_repeat",
  dhikr: "dhikr",
  /** إشعارات هادئة (بلا صوت ولا اهتزاز) أثناء وقت الصلاة */
  quiet: "quiet",
  /**
   * قناة صوت الأذان (ملف assets/sounds/adhan.mp3).
   * صوت القناة في أندرويد لا يتغيّر بعد إنشائها، فرفعنا الرقم (v2) لقناة جديدة نظيفة.
   */
  adhan: "prayer_adhan_v2",
  /** تذكيرات العدّادات (لحظاتي) */
  countdowns: "countdowns",
} as const;

/** فئة الإشعار التي تحمل زري «صليت» و«ذكّرني بعد 10 د» (نفس المعرّف في الجدولة والتعريف) */
export const PRAYER_CATEGORY = "action-prayer";
export const ACTION_DONE = "done";
export const ACTION_SNOOZE = "snooze";
export const SNOOZE_MIN = 10;

/**
 * البادئات التي يديرها التزامن فقط. أي إشعار آخر (مثل الإشعارات التجريبية) لا يُلمس. تكرارات الصلاة تبدأ بـ prayer-rep- فتدخل ضمن prayer-.
 */
export const MANAGED_PREFIXES = ["prayer-", "event-", "appt-", "task-", "dhikr-", "cd-", "debt-", "backup-"] as const;
export const PRAYER_PREFIXES = ["prayer-", "dhikr-"] as const;

/** Android يحدّ الإشعارات المجدولة (~500). نبقى تحت 400 */
export const MAX_SCHEDULED = 400;
export const PRAYER_DAYS = 5; // قبل + أذان
export const REPEAT_DAYS = 2; // تكرارات الصلاة + الأذكار
export const EVENT_DAYS = 14;

// ───────────────────────── نموذج الإشعار المخطَّط ─────────────────────────

export type Planned = {
  id: string;
  title: string;
  body: string;
  date: Date;
  channel: string;
  data?: Record<string, unknown>;
  category?: string;
};

export const startsWithAny = (id: string, prefixes: readonly string[]) => prefixes.some((p) => id.startsWith(p));

/** يلغي إشعارات التزامن فقط (حسب البادئة) ويعيد عدد ما بقي مجدولًا من غيرها */
export async function cancelManaged(prefixes: readonly string[]): Promise<number> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  const mine = all.map((n) => n.identifier).filter((id) => startsWithAny(id, prefixes));
  for (let i = 0; i < mine.length; i += 20) {
    await Promise.all(mine.slice(i, i + 20).map((id) => Notifications.cancelScheduledNotificationAsync(id)));
  }
  return all.length - mine.length;
}

/** ميزانية: عند تجاوز الحد تسقط الأبعد زمنًا أولًا */
export function applyBudget(items: Planned[], max: number): Planned[] {
  const sorted = [...items].sort((a, b) => a.date.getTime() - b.date.getTime());
  if (sorted.length <= max) return sorted;
  if (__DEV__) {
    console.warn(`[notifications] تجاوز الميزانية: ${sorted.length} > ${max}، أُسقط ${sorted.length - max} الأبعد زمنًا`);
  }
  return sorted.slice(0, Math.max(0, max));
}

export async function scheduleAll(items: Planned[]): Promise<void> {
  const now = Date.now() + 5000;
  const future = items.filter((p) => p.date.getTime() > now);
  // دفعات متوازية صغيرة: أسرع من التسلسل وأخف على الجسر
  for (let i = 0; i < future.length; i += 20) {
    await Promise.all(
      future.slice(i, i + 20).map((p) =>
        Notifications.scheduleNotificationAsync({
          identifier: p.id,
          content: {
            title: p.title,
            body: p.body,
            sound: p.channel !== CHANNEL.quiet,
            ...(p.data ? { data: p.data } : {}),
            ...(p.category ? { categoryIdentifier: p.category } : {}),
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: p.date,
            channelId: p.channel,
          },
        }).catch((e) => {
          if (__DEV__) console.warn("[notifications] فشلت جدولة", p.id, e);
        }),
      ),
    );
  }
}

export async function logScheduleDev(label: string) {
  if (!__DEV__) return;
  const all = await Notifications.getAllScheduledNotificationsAsync();
  const kinds: Record<string, number> = {};
  for (const n of all) {
    const k = n.identifier.startsWith("prayer-before-")
      ? "قبل"
      : n.identifier.startsWith("prayer-rep-")
        ? "تكرار"
        : n.identifier.startsWith("prayer-")
          ? "أذان/شروق"
          : n.identifier.split("-")[0];
    kinds[k] = (kinds[k] ?? 0) + 1;
  }
  console.log(`[notifications] ${label}: المجموع ${all.length}`, kinds);
}

/** كل عمليات الجدولة تمرّ بطابور واحد حتى لا تتداخل (الإلغاء مع الجدولة) */
let queue: Promise<unknown> = Promise.resolve();
export function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job);
  queue = next.catch(() => undefined);
  return next;
}

export type Hydratable = { persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } };
export function whenHydrated(store: Hydratable): Promise<void> {
  if (store.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const off = store.persist.onFinishHydration(() => {
      off();
      resolve();
    });
  });
}
