import { iso, plusDays, NUM_ALT, numOf, type Hit, find } from "./text";
import { WEEKDAYS, MONTHS } from "./tables";

export type DateHit = { date: string; hits: Hit[]; weekly?: number; daily?: boolean };

export function extractDate(t: string, now: Date, time: string | null): DateHit | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const m1 = find(t, /(?:^| )بعد (?:غد|بكره|بكرا|بعد غد)(?= |$)/);
  if (m1) return { date: iso(plusDays(today, 2)), hits: [m1.hit] };

  const tomorrow = find(t, /(?:^| )(?:غدا|غدا|غد|بكره|بكرا|بكرة)(?= |$)/);
  if (tomorrow) return { date: iso(plusDays(today, 1)), hits: [tomorrow.hit] };

  const tonight = find(t, /(?:^| )(?:الليله|هالليله|الليلة)(?= |$)/);
  if (tonight) return { date: iso(today), hits: [tonight.hit] };

  const td = find(t, /(?:^| )(?:اليوم|هاليوم|الان|حالا|هسا)(?= |$)/);
  if (td) return { date: iso(today), hits: [td.hit] };

  const everyDay = find(t, /(?:^| )كل يوم(?= |$)/);
  if (everyDay) return { date: iso(today), hits: [everyDay.hit], daily: true };

  const inN = find(t, new RegExp(`(?:^| )بعد (\\d+|${NUM_ALT}) (?:ايام|يوم|اسبوع|اسابيع)(?= |$)`));
  if (inN) {
    const n = numOf(inN.m[1]) ?? 1;
    const isWeek = /اسبوع|اسابيع/.test(inN.m[0]);
    return { date: iso(plusDays(today, isWeek ? n * 7 : n)), hits: [inN.hit] };
  }
  const in2 = find(t, /(?:^| )بعد (يومين|اسبوعين|اسبوع)(?= |$)/);
  if (in2) return { date: iso(plusDays(today, in2.m[1] === "يومين" ? 2 : in2.m[1] === "اسبوعين" ? 14 : 7)), hits: [in2.hit] };

  // 15/12 أو 15-12-2026
  const num = find(t, /(?:^| )(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?(?= |$)/);
  if (num) {
    const d = Number(num.m[1]);
    const mo = Number(num.m[2]);
    let y = num.m[3] ? Number(num.m[3]) : today.getFullYear();
    if (y < 100) y += 2000;
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
      let dt = new Date(y, mo - 1, d);
      if (!num.m[3] && dt < today) dt = new Date(y + 1, mo - 1, d);
      return { date: iso(dt), hits: [num.hit] };
    }
  }

  // 15 كانون الأول
  for (const [re, mo] of MONTHS) {
    const mm = find(t, new RegExp(`(?:^| )(\\d{1,2}) (?:من )?${re.source}(?: (\\d{4}))?(?= |$)`));
    if (mm) {
      const d = Number(mm.m[1]);
      let y = mm.m[2] ? Number(mm.m[2]) : today.getFullYear();
      let dt = new Date(y, mo - 1, d);
      if (!mm.m[2] && dt < today) {
        y += 1;
        dt = new Date(y, mo - 1, d);
      }
      return { date: iso(dt), hits: [mm.hit] };
    }
  }

  // اسم يوم أسبوع (+ «القادم/الجاي» تعني الأسبوع التالي)
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const every = find(t, /(?:^| )كل (?:يوم )?(?=الاحد|الاثنين|الاتنين|الثلاثاء|الثلاثا|التلات|الاربعاء|الاربعا|الخميس|الجمعه|السبت)/);
  for (const [re, wd] of WEEKDAYS) {
    const w = find(t, re);
    if (!w) continue;
    const next = find(t, /(?:^| )(?:القادم|الجاي|التالي|الجايه|القادمه)(?= |$)/);
    const hits = [w.hit];
    if (next) hits.push(next.hit);
    if (every) hits.push(every.hit);
    let diff = (wd - today.getDay() + 7) % 7;
    if (diff === 0) {
      const tm = time ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : -1;
      if (next || (tm >= 0 && tm <= nowMin)) diff = 7;
    }
    if (next && diff < 7 && diff !== 0 && /(?:القادم|الجاي)/.test(t) && wd <= today.getDay()) diff += 0;
    return { date: iso(plusDays(today, diff)), hits, weekly: every ? wd : undefined };
  }

  const nextWeek = find(t, /(?:^| )(?:الاسبوع|اسبوع) (?:القادم|الجاي|الجايه|القادمه)(?= |$)/);
  if (nextWeek) return { date: iso(plusDays(today, 7)), hits: [nextWeek.hit] };

  return null;
}
