import { addDays, combine, fmtTimeDate, toISO, toMinutes } from "@/lib/common/dates";
import { CITY, FARD, PRAYER_LABELS, getPrayerTimes } from "@/lib/islamic/prayer";
import { usePrayerLog, type FardKey } from "@/store/prayer/usePrayerLog";
import type { PrayerKey, Settings, Task } from "@/types";
import { CHANNEL, PRAYER_CATEGORY, PRAYER_DAYS, REPEAT_DAYS, type Planned } from "./core";

// ───────────────────────── الصلاة والأذكار ─────────────────────────

/** هل الوقت ضمن ساعات الهدوء (قد تعبر منتصف الليل) */
function inQuiet(d: Date, from: string, to: string): boolean {
  const f = toMinutes(from);
  const t = toMinutes(to);
  if (f === t) return false;
  const m = d.getHours() * 60 + d.getMinutes();
  return f < t ? m >= f && m < t : m >= f || m < t;
}

/** نهاية نافذة تكرار الصلاة: الفجر=الشروق، العشاء=بداية الهدوء، وغيرهما=الصلاة التالية */
function windowEnd(
  k: FardKey,
  iso: string,
  times: Record<PrayerKey, Date>,
  quietFrom: string,
): Date {
  switch (k) {
    case "fajr":
      return times.sunrise;
    case "dhuhr":
      return times.asr;
    case "asr":
      return times.maghrib;
    case "maghrib":
      return times.isha;
    case "isha": {
      let end = combine(iso, quietFrom);
      if (end.getTime() <= times.isha.getTime()) end = new Date(end.getTime() + 86400000);
      return end;
    }
  }
}

function fmtElapsed(min: number): string {
  if (min < 60) return `${min} د`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  const hs = h === 1 ? "ساعة" : h === 2 ? "ساعتان" : `${h} ساعات`;
  return m ? `${hs} و${m} د` : hs;
}

type LogState = Pick<ReturnType<typeof usePrayerLog.getState>, "done" | "snoozeUntil">;
const isDoneIn = (log: LogState, iso: string, k: FardKey) => !!log.done[iso]?.[k];

/** كل إشعارات الصلاة والأذكار للأيام القادمة */
export function buildPrayerItems(settings: Settings, log: LogState, from: Date = new Date()): Planned[] {
  const out: Planned[] = [];
  const rem = settings.prayerReminders;
  const dh = settings.dhikr;
  const today = toISO(from);

  for (let i = 0; i < PRAYER_DAYS; i++) {
    const iso = addDays(today, i);
    const times = getPrayerTimes(combine(iso, "12:00"), settings);

    for (const k of FARD) {
      if (!settings.prayerNotify[k]) continue; // المفتاح الرئيسي للصلاة
      const label = PRAYER_LABELS[k];
      const data = { prayer: k, iso };

      // قبل الصلاة
      if (rem?.before.enabled && rem.before.minutes > 0) {
        out.push({
          id: `prayer-before-${iso}-${k}`,
          title: `بقي ${rem.before.minutes} دقيقة على صلاة ${label}`,
          body: `${label} • ${fmtTimeDate(times[k])} بتوقيت ${CITY.name}`,
          date: new Date(times[k].getTime() - rem.before.minutes * 60000),
          channel: CHANNEL.prayerBefore,
          data,
        });
      }

      // عند الأذان (يبقى كما كان: مفعّل افتراضيًا)
      if (!rem || rem.atAdhan.enabled) {
        out.push({
          id: `prayer-${iso}-${k}`,
          title: `حان وقت ${label}`,
          body: `${label} • ${fmtTimeDate(times[k])} بتوقيت ${CITY.name}`,
          date: times[k],
          channel: !rem || rem.atAdhan.sound !== false ? CHANNEL.adhan : CHANNEL.prayer,
          data,
          category: PRAYER_CATEGORY,
        });
      }

      // تكرار بعد الأذان (يومان فقط)
      if (rem?.repeat.enabled && i < REPEAT_DAYS && !isDoneIn(log, iso, k as FardKey)) {
        const step = Math.max(1, rem.repeat.everyMin) * 60000;
        const end = windowEnd(k as FardKey, iso, times, rem.repeat.quietFrom).getTime();
        let t = times[k].getTime() + step;
        const snoozed = log.snoozeUntil[`${iso}-${k}`];
        if (snoozed && snoozed > t) t = snoozed; // «ذكّرني بعد 10 د»
        let n = 1;
        for (; t < end; t += step) {
          const d = new Date(t);
          if (inQuiet(d, rem.repeat.quietFrom, rem.repeat.quietTo)) continue;
          const elapsed = Math.round((t - times[k].getTime()) / 60000);
          out.push({
            id: `prayer-rep-${iso}-${k}-${n++}`,
            title: `لم تُقم صلاة ${label} بعد`,
            body: `مضى ${fmtElapsed(elapsed)} على الأذان`,
            date: d,
            channel: CHANNEL.prayerRepeat,
            data,
            category: PRAYER_CATEGORY,
          });
        }
      }
    }

    // الشروق (كما كان)
    if (settings.prayerNotify.sunrise) {
      out.push({
        id: `prayer-${iso}-sunrise`,
        title: "الشروق",
        body: fmtTimeDate(times.sunrise),
        date: times.sunrise,
        channel: CHANNEL.prayer,
      });
    }
  }

  // الأذكار (يومان)
  if (dh?.enabled && dh.texts.length > 0) {
    for (let i = 0; i < REPEAT_DAYS; i++) {
      const iso = addDays(today, i);
      const times = getPrayerTimes(combine(iso, "12:00"), settings);
      const avoid = Math.max(0, dh.avoidPrayerMin) * 60000;
      const winStart = combine(iso, dh.from).getTime();
      const winEnd = combine(iso, dh.to).getTime();
      if (winEnd <= winStart) continue;

      const prayerTimes = FARD.map((k) => times[k].getTime());
      /** يزيح الوقت خارج نطاق ± avoid حول الصلوات، أو null إن لم يبقَ مكان */
      const clear = (t: number): number | null => {
        let cur = t;
        for (let guard = 0; guard < 6; guard++) {
          const hit = prayerTimes.find((p) => Math.abs(cur - p) < avoid);
          if (hit === undefined) return cur <= winEnd ? cur : null;
          cur = hit + avoid;
        }
        return null;
      };

      const slots: number[] = [];
      if (dh.mode === "interval") {
        const step = Math.max(5, dh.everyMin) * 60000;
        for (let t = winStart; t <= winEnd; t += step) {
          if (clear(t) === t) slots.push(t); // نمط الفاصل: نتخطى الوقت المتعارض مع الصلاة
        }
      } else {
        const count = Math.max(1, Math.round(dh.countPerDay));
        const span = winEnd - winStart;
        for (let j = 0; j < count; j++) {
          const c = clear(winStart + (span * (j + 1)) / (count + 1));
          if (c !== null && !slots.includes(c)) slots.push(c);
        }
      }

      // تدوير النصوص بالترتيب، وبداية مختلفة كل يوم
      const dayNo = Math.floor(combine(iso, "12:00").getTime() / 86400000);
      slots.forEach((t, j) => {
        const d = new Date(t);
        const hhmm = `${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
        out.push({
          id: `dhikr-${iso}-${hhmm}`,
          title: "ذِكر",
          body: dh.texts[(dayNo + j) % dh.texts.length],
          date: d,
          channel: CHANNEL.dhikr,
        });
      });
    }
  }

  return out;
}


/** نوافذ الصلاة (من الأذان حتى بعده بـ minutes) للأيام القادمة، بالميلي ثانية */
export function prayerQuietWindows(settings: Settings, days: number): Array<[number, number]> {
  const q = settings.prayerReminders.quiet;
  if (!q?.enabled) return [];
  const out: Array<[number, number]> = [];
  const base = new Date();
  for (let i = 0; i < days; i++) {
    const t = getPrayerTimes(new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, 12), settings);
    for (const k of FARD) {
      const a = t[k].getTime();
      out.push([a, a + q.minutes * 60000]);
    }
  }
  return out;
}

/** يحوّل قناة الإشعار إلى «هادئة» إن وقع داخل نافذة صلاة */
export function quietize(items: Planned[], windows: Array<[number, number]>): Planned[] {
  if (windows.length === 0) return items;
  return items.map((p) => {
    const t = p.date.getTime();
    return windows.some(([a, b]) => t >= a && t < b) ? { ...p, channel: CHANNEL.quiet } : p;
  });
}
