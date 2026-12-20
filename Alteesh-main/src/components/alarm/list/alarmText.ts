import { DAYS_SHORT, WEEK_ORDER } from "@/constants/arabic";
import { addDays, combine, fmtTime, toISO } from "@/lib/dates";
import { type AlarmItem } from "@/types";

/** أقرب تاريخ لتشغيل منبّه مرة واحدة */
export function nextOnceDate(time: string): string {
  const today = toISO(new Date());
  return combine(today, time).getTime() > Date.now() ? today : addDays(today, 1);
}

export const describe = (a: AlarmItem) => {
  if (a.days.length === 0) return a.onceDate === toISO(new Date()) ? "اليوم" : "مرة واحدة";
  if (a.days.length === 7) return "كل يوم";
  return WEEK_ORDER.filter((d) => a.days.includes(d))
    .map((d) => DAYS_SHORT[d])
    .join(" • ");
};

export const timeParts = (a: AlarmItem): [string, string] => {
  const [t, suffix] = fmtTime(a.time).split(" ");
  return [t, suffix];
};