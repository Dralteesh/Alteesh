import { ClrLight as Clr } from "@/design/ui";
import { DAYS } from "@/constants/arabic";
import { DS } from "@/design/tokens";
import type { DayPoint, Kind, Theme } from "@/lib/forecast/weather";

/** عدد الساعات المعروضة في الشاشة (من الساعة الحالية فصاعدًا) */
export const HOURS_SHOWN = 48;

/** ألوان السماء (تدرّج أعلى/أسفل) بحسب الحالة: كلها من عائلة الكحلي/النيلي لتنسجم مع بقية الشاشات */
export function skyOf(k: Kind, isDay: boolean): [string, string] {
  if (!isDay) return k === "clear" || k === "partly" ? ["#2E40A8", "#16206B"] : ["#2A3677", "#141B4A"];
  switch (k) {
    case "clear":
      return ["#4F8DFF", "#2757E0"];
    case "partly":
      return ["#4C87F5", "#3361D4"];
    case "cloudy":
      return ["#6F86BC", "#42558C"];
    case "fog":
      return ["#7D8CAE", "#4D5A7E"];
    case "drizzle":
    case "rain":
      return ["#4263B0", "#26397A"];
    case "snow":
      return ["#7FA8EA", "#5078C8"];
    case "storm":
      return ["#6A55D6", "#2F2678"];
  }
}

/** ثيم الصفحات الداكنة (يُمرَّر لمنحنى الساعات) */
export const DARK: Theme = { bg: DS.night, ink: Clr.white, soft: DS.glass, shape: DS.accent, shape2: "#93C5FD", accent: "#93C5FD", dark: true };
export const isDayAt = (iso: string, days: DayPoint[], fallback: boolean) => {
  const d = days.find((x) => x.date === iso.slice(0, 10));
  if (!d || !d.sunrise || !d.sunset) return fallback;
  return iso >= d.sunrise && iso < d.sunset;
};

export const dayName = (date: string, i: number) => (i === 0 ? "اليوم" : i === 1 ? "غدًا" : DAYS[new Date(`${date}T12:00:00`).getDay()]);

export const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
};
export const arc = (cx: number, cy: number, r: number, from: number, to: number) => {
  const a = polar(cx, cy, r, from);
  const b = polar(cx, cy, r, to);
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
};
