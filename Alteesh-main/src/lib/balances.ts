import type { ClinicSession, Payment } from "@/types";

/**
 * مجاميع كل المرضى مرة واحدة O(جلسات+دفعات) وتُخزَّن لآخر زوج مصفوفات (الحالة غير قابلة للتعديل في zustand،
 * فالمرجع نفسه = المحتوى نفسه). كان كل نداء `patientBalance` يمسح كل الجلسات والدفعات، فصار حساب أرصدة
 * مئات المرضى (الرئيسية والعيادة والمواعيد) تربيعيًا. ترتيب الجمع داخل المريض كما في المصفوفة فالنتيجة مطابقة.
 */
let totalsS: ClinicSession[] | null = null;
let totalsP: Payment[] | null = null;
let totals = new Map<string, { charged: number; paid: number }>();

function totalsOf(sessions: ClinicSession[], payments: Payment[]) {
  if (sessions !== totalsS || payments !== totalsP) {
    const m = new Map<string, { charged: number; paid: number }>();
    const row = (id: string) => {
      let r = m.get(id);
      if (!r) m.set(id, (r = { charged: 0, paid: 0 }));
      return r;
    };
    for (const s of sessions) row(s.patientId).charged += s.cost;
    for (const p of payments) row(p.patientId).paid += p.amount;
    totals = m;
    totalsS = sessions;
    totalsP = payments;
  }
  return totals;
}

/** رصيد المريض: المستحق (الجلسات) - المدفوع */
export function patientBalance(
  patientId: string,
  sessions: ClinicSession[],
  payments: Payment[],
) {
  const t = totalsOf(sessions, payments).get(patientId);
  const charged = t?.charged ?? 0;
  const paid = t?.paid ?? 0;
  return { charged, paid, balance: charged - paid };
}
