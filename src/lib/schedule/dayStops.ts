import type { AgendaItem } from "./agenda";
import { toMinutes } from "../common/dates";

export type Stop = { it: AgendaItem; s: number; e: number } | { it: null; s: number; e: number };

/**
 * محطات اليوم بالترتيب، مع محطة «فراغ» عند وجود ساعة فارغة أو أكثر.
 * موعد المريض يشغل وقته دائمًا مهما طال؛ الدوام/المناوبة الطويلة وحدها خلفية لا تُحسب.
 */
export function stopsFor(items: AgendaItem[], longMin: number): Stop[] {
  const sorted = items
    .map((it) => {
      const s = it.continuation ? 0 : toMinutes(it.startTime);
      const end = it.endsNextDay ? 1440 : toMinutes(it.endTime);
      return { it, s, e: end > s ? end : Math.min(1440, s + 30) };
    })
    .sort((a, b) => a.s - b.s);
  const out: Stop[] = [];
  let busyTo = -1;
  for (const p of sorted) {
    const busy = p.it.source === "appointment" || p.e - p.s < longMin;
    if (busy && busyTo >= 0 && p.s - busyTo >= 60) out.push({ it: null, s: busyTo, e: p.s });
    if (busy) busyTo = Math.max(busyTo, p.e);
    out.push(p);
  }
  return out;
}
