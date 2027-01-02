/** اختيار الموعد المحدَّد في «اليوم» بثلاثة أعمدة (ويندوز). منطق نقي يُختبر في Node. */
import { toMinutes } from "../common/dates";

type Slot = { id: string; startTime: string; durationMin: number; status: string };

/**
 * المحدَّد افتراضيًا (القائمة مرتّبة بالوقت): في يوم اليوم من وصل، ثم أول موعد مجدول لم ينتهِ وقته،
 * وإلا أول موعد. المختار يدويًا يبقى ما دام في القائمة.
 */
export function pickAppt<T extends Slot>(list: T[], chosen: string | null, isToday: boolean, nowMin: number): T | undefined {
  const kept = list.find((a) => a.id === chosen);
  if (kept) return kept;
  if (isToday) {
    const now =
      list.find((a) => a.status === "arrived") ??
      list.find((a) => a.status === "scheduled" && toMinutes(a.startTime) + a.durationMin > nowMin);
    if (now) return now;
  }
  return list[0];
}
