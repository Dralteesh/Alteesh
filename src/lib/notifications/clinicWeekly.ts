import { addDays, combine, toISO } from "@/lib/common/dates";
import { useClinic } from "@/store/clinic/useClinic";
import { useDevice } from "@/store/settings/useDevice";
import { fmtMoney } from "@/lib/common/format";
import { CHANNEL, type Planned } from "./core";

/**
 * تنبيهان أسبوعيان للعيادة:
 *  - السبت 9ص: مرضى عليهم رصيد ولم يدفعوا منذ أكثر من 30 يومًا (إن وُجدوا)
 *  - الجمعة 10ص: تذكير بنسخة احتياطية إن مرّ أسبوع على آخر نسخة
 * لا ملفات تُكتب تلقائيًا: النسخة تحوي بيانات مرضى، فيحفظها المستخدم بنفسه (مشفّرة إن شاء).
 */
export function buildClinicWeekly(now: Date, currency: string): Planned[] {
  const out: Planned[] = [];
  const cl = useClinic.getState();
  if (!cl.patients.length) return out;
  const iso = toISO(now);
  const nextDow = (dow: number, hhmm: string): Date => {
    let add = (dow - now.getDay() + 7) % 7;
    if (add === 0 && now.getTime() >= combine(iso, hhmm).getTime()) add = 7;
    return combine(addDays(iso, add), hhmm);
  };

  const lastPay = new Map<string, string>();
  const firstSession = new Map<string, string>();
  const bal = new Map<string, number>();
  for (const p of cl.payments) {
    bal.set(p.patientId, (bal.get(p.patientId) ?? 0) - p.amount);
    if (p.amount > 0 && (lastPay.get(p.patientId) ?? "") < p.date) lastPay.set(p.patientId, p.date);
  }
  for (const s of cl.sessions) {
    bal.set(s.patientId, (bal.get(s.patientId) ?? 0) + s.cost);
    const f = firstSession.get(s.patientId);
    if (!f || s.date < f) firstSession.set(s.patientId, s.date);
  }
  let count = 0;
  let total = 0;
  let only = "";
  for (const [pid, b] of bal) {
    if (b <= 0) continue;
    const since = lastPay.get(pid) ?? firstSession.get(pid);
    if (since && (Date.parse(iso) - Date.parse(since)) / 86400000 > 30) {
      count++;
      only = pid;
      total += b;
    }
  }
  if (count > 0) {
    out.push({
      id: "debt-weekly",
      // مريض واحد: افتح ملفه؛ أكثر: افتح تبويب المالية
      data: count === 1 ? { patientId: only } : { clinicTab: "money" },
      title: "ذمم متأخرة",
      body: `${count} ${count === 1 ? "مريض لم يدفع" : "مرضى لم يدفعوا"} منذ أكثر من 30 يومًا • المجموع ${fmtMoney(total, currency)}`,
      date: nextDow(6, "09:00"),
      channel: useDevice.getState().hideClinicOnLock !== false ? CHANNEL.clinicPrivate : CHANNEL.events,
    });
  }

  const last = useDevice.getState().lastBackupAt;
  if (!last || now.getTime() - last > 7 * 86400000) {
    out.push({
      id: "backup-weekly",
      title: "نسخة احتياطية",
      body: "مرّ أسبوع على آخر نسخة احتياطية. احفظ نسخة من بيانات العيادة الآن (الأمان ← نسخة احتياطية).",
      date: nextDow(5, "10:00"),
      channel: CHANNEL.events,
    });
  }
  return out;
}
