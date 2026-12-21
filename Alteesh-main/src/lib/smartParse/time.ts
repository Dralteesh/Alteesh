import { type SmartKind } from "./types";
import { pad, NUM_ALT, numOf, type Hit, find } from "./text";

export type PartPeriod = "am" | "pm" | "noon" | "night" | null;

export function periodOf(t: string): PartPeriod {
  if (/(?:^| )(?:صباحا|صباح|الصبح|فجرا|الفجر|ص)(?= |$)/.test(t)) return "am";
  if (/(?:^| )(?:ظهرا|الظهر|ظهر)(?= |$)/.test(t)) return "noon";
  if (/(?:^| )(?:عصرا|العصر|مساء|مساءا|المغرب|العشاء|م|بعد الظهر|بعد العصر)(?= |$)/.test(t)) return "pm";
  if (/(?:^| )(?:ليلا|الليل|بالليل|منتصف الليل)(?= |$)/.test(t)) return "night";
  return null;
}

export function to24(h: number, p: PartPeriod, kind: SmartKind | null): number {
  if (h > 12) return h;
  if (p === "am") return h === 12 ? 0 : h;
  if (p === "noon") return h === 12 ? 12 : h < 6 ? h + 12 : h;
  if (p === "pm") return h === 12 ? 12 : h + 12;
  if (p === "night") return h === 12 ? 0 : h >= 6 ? h + 12 : h;
  // بلا إشارة: المنبّه صباحًا غالبًا، والمواعيد 1–6 عصرًا
  if (kind === "alarm") return h === 12 ? 12 : h;
  if (h >= 1 && h <= 6) return h + 12;
  return h;
}

/** يستخرج الوقت من النص؛ يعيد null إن لم يجد */
export function extractTime(
  t: string,
  now: Date,
  kind: SmartKind | null,
): { time: string; hits: Hit[]; relative?: Date } | null {
  // بعد N دقيقة/ساعة
  const hh = find(t, /(?:^| )بعد ساعه (?:و ?(نصف|ربع))(?= |$)/);
  if (hh) {
    const at = new Date(now.getTime() + (hh.m[1] === "نصف" ? 90 : 75) * 60000);
    return { time: `${pad(at.getHours())}:${pad(at.getMinutes())}`, hits: [hh.hit], relative: at };
  }
  const rel = find(
    t,
    new RegExp(`(?:^| )بعد (?:(\\d+(?:\\.\\d+)?|${NUM_ALT}) )?(نصف ساعه|ربع ساعه|ساعتين|ساعه|ساعات|دقيقه|دقائق|دقيقتين)(?= |$)`),
  );
  if (rel) {
    const n = numOf(rel.m[1]) ?? 1;
    const unit = rel.m[2];
    let mins = 0;
    if (unit === "نصف ساعه") mins = 30;
    else if (unit === "ربع ساعه") mins = 15;
    else if (unit === "ساعتين") mins = 120;
    else if (unit === "دقيقتين") mins = 2;
    else if (unit === "ساعه" || unit === "ساعات") mins = Math.round(n * 60);
    else mins = Math.round(n);
    const at = new Date(now.getTime() + mins * 60000);
    return { time: `${pad(at.getHours())}:${pad(at.getMinutes())}`, hits: [rel.hit], relative: at };
  }

  const per = periodOf(t);

  // 17:30 أو 5:30
  const colon = find(t, /(?:^| )(?:الساعه )?(\d{1,2}):(\d{2})(?: (?:صباحا|صباح|ص|مساء|مساءا|م|ظهرا|عصرا|ليلا|الفجر|الظهر|العصر|المغرب|العشاء))?(?= |$)/);
  if (colon) {
    const h = Number(colon.m[1]);
    const mi = Number(colon.m[2]);
    if (h <= 24 && mi < 60) {
      const hh = to24(h, per, kind) % 24;
      return { time: `${pad(hh)}:${pad(mi)}`, hits: [colon.hit] };
    }
  }

  // الساعة 5 ونصف / وربع / الا ربع / و 20 دقيقة
  const word = find(
    t,
    /(?:^| )(?:الساعه|الساعة|ساعه) (\d{1,2})(?: (?:و ?(نصف|ربع|ثلث)|الا (ربع|ثلث)|و ?(\d{1,2}) دقيقه))?(?: (?:صباحا|صباح|ص|مساء|مساءا|م|ظهرا|عصرا|ليلا|الفجر|الظهر|العصر|المغرب|العشاء|بعد الظهر))?(?= |$)/,
  );
  if (word) {
    let h = Number(word.m[1]);
    let mi = 0;
    if (word.m[2] === "نصف") mi = 30;
    else if (word.m[2] === "ربع") mi = 15;
    else if (word.m[2] === "ثلث") mi = 20;
    else if (word.m[3] === "ربع") {
      mi = 45;
      h -= 1;
    } else if (word.m[3] === "ثلث") {
      mi = 40;
      h -= 1;
    } else if (word.m[4]) mi = Number(word.m[4]);
    if (h >= 0 && h <= 24 && mi < 60) {
      const base = to24(h < 1 ? 12 : h, per, kind);
      return { time: `${pad(base % 24)}:${pad(mi)}`, hits: [word.hit] };
    }
  }

  // «5 مساء» / «٨ صباحا» (رقم + إشارة فترة)
  const bare = find(t, /(?:^| )(\d{1,2}) (?:و ?(نصف|ربع) )?(صباحا|صباح|ص|مساء|مساءا|م|ظهرا|عصرا|ليلا|بعد الظهر|العصر|الظهر)(?= |$)/);
  if (bare) {
    const h = Number(bare.m[1]);
    const mi = bare.m[2] === "نصف" ? 30 : bare.m[2] === "ربع" ? 15 : 0;
    if (h >= 1 && h <= 12) {
      return { time: `${pad(to24(h, periodOf(bare.m[3]), kind) % 24)}:${pad(mi)}`, hits: [bare.hit] };
    }
  }

  // «بعد الظهر/العصر/المغرب/العشاء» وحدها = وقت تقريبي
  const named = find(t, /(?:^| )(?:وقت |عند |قبل )?(الفجر|الظهر|العصر|المغرب|العشاء)(?= |$)/);
  if (named) {
    const map: Record<string, string> = { الفجر: "05:00", الظهر: "12:30", العصر: "15:30", المغرب: "18:00", العشاء: "19:30" };
    return { time: map[named.m[1]], hits: [named.hit] };
  }
  return null;
}
