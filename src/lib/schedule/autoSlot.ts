import type { AgendaInput } from "@/lib/schedule/agenda";
import { findClashes } from "@/lib/schedule/conflicts";
import { addDays, minutesToTime } from "@/lib/common/dates";
import { useSettings } from "@/store/settings/useSettings";
import type { Appointment } from "@/types";

/**
 * أقرب وقت فارغ (خطوة 15 د، ضمن ساعات دوام العيادة وأيامها من الإعدادات؛ الافتراضي 09:00–20:00) لموعد تلقائي، الأقرب إلى wantMin.
 * يتجنب كل التعارضات (مواعيد، دوام، مناوبات). يجرّب اليوم المقترح ثم الأيام التالية حتى spanDays.
 * يُرجع null إن لم يجد، فلا يُنشأ الموعد ويُعاد المحاولة لاحقًا.
 */
export function findFreeSlot(
  date: string,
  dur: number,
  input: AgendaInput,
  extra: Appointment[] = [],
  wantMin = 10 * 60,
  spanDays = 7,
): { date: string; startTime: string } | null {
  const merged: AgendaInput = { ...input, appointments: [...input.appointments, ...extra] };
  const st = useSettings.getState();
  const toMin = (t: string, fb: number) => {
    const [h, mi] = (t || "").split(":").map(Number);
    return Number.isFinite(h) && Number.isFinite(mi) ? h * 60 + mi : fb;
  };
  const from = toMin(st.workFrom, 9 * 60);
  const to = toMin(st.workTo, 20 * 60);
  const days = Array.isArray(st.workDays) && st.workDays.length ? st.workDays : [0, 1, 2, 3, 4, 5, 6];
  for (let d = 0; d <= spanDays; d++) {
    const day = addDays(date, d);
    // يوم عطلة العيادة: لا موعد تلقائي فيه
    if (!days.includes(new Date(`${day}T12:00:00`).getDay())) continue;
    let best: number | null = null;
    for (let m = from; m + dur <= to; m += 15) {
      if (findClashes(day, minutesToTime(m), dur, merged).length) continue;
      if (best == null || Math.abs(m - wantMin) < Math.abs(best - wantMin)) best = m;
    }
    if (best != null) return { date: day, startTime: minutesToTime(best) };
  }
  return null;
}
