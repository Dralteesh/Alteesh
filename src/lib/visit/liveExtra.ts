/**
 * بطاقات التعويضات والزرع والتقويم في «الجلسة الجارية» (الدفعتان 4 و5): دوال نقية بلا React ولا مخازن.
 * كلها تكتب في `Appointment.extra` (حقول اختيارية بلا ترحيل) وتعيد استعمال `remembered` و`labFlow` ولا تكرّر منطقهما.
 */
import { labSpecText } from "@/lib/treatment/labFlow";
import { wireProgress } from "@/lib/dental/orthoCare";
import type { Remembered } from "@/lib/patients/typeVisit";
import type { Appointment, ApptExtra } from "@/types";
import type { LabOrder } from "@/types/extras";

/** الأنماط التي تحفظ بطاقاتها في إعدادات الموعد عبر `withExtra` */
export type LiveExtraType = "ortho" | "implant" | "crowns";
export type ExtraVal = string | number | null | undefined;

export const EXTRA_TEXT_MAX = 60;

/**
 * يدمج حقولًا في إعدادات نمط واحد دون المساس ببقية الأنماط ولا بالحقول غير المذكورة.
 * `undefined` يُهمل (لا يغيّر)، و`null` أو النص الفارغ (بعد القصّ) يمسح الحقل، وإن فرغ النمط حُذف من `extra`.
 */
export function withExtra(extra: ApptExtra | undefined, type: LiveExtraType, patch: Record<string, ExtraVal>): ApptExtra {
  const cur: Record<string, unknown> = { ...((extra?.[type] as Record<string, unknown> | undefined) ?? {}) };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    const val = typeof v === "string" ? v.trim().slice(0, EXTRA_TEXT_MAX) : v;
    if (val === null || val === "") delete cur[k];
    else cur[k] = val;
  }
  const out: ApptExtra = { ...(extra ?? {}) };
  if (Object.keys(cur).length) (out as Record<string, unknown>)[type] = cur;
  else delete out[type];
  return out;
}

// ───────────────────────────── التعويضات (الدفعة 4)

/** طلب المخبر الذي تخدمه الجلسة: المربوط صراحةً، وإلا الطلب المفتوح الوحيد للمريض (ولسنّ الموعد إن وُجدت أسنان). أكثر من واحد ← لا تخمين */
export function crownLabTarget(orders: LabOrder[], appt: Pick<Appointment, "patientId" | "teeth" | "extra">): LabOrder | undefined {
  const mine = orders.filter((o) => o.patientId === appt.patientId);
  const id = appt.extra?.crowns?.labOrderId;
  if (id) {
    const linked = mine.find((o) => o.id === id);
    if (linked) return linked;
  }
  const teeth = appt.teeth ?? [];
  const open = mine.filter((o) => o.status !== "fitted" && (!teeth.length || (!!o.tooth && teeth.includes(o.tooth))));
  return open.length === 1 ? open[0] : undefined;
}

/** المادة واللون المعروضان: ما كُتب في الموعد، وإلا مواصفات طلب المخبر الهدف */
export function crownSpec(appt: Pick<Appointment, "extra">, order: LabOrder | undefined): { material: string; shade: string } {
  return { material: appt.extra?.crowns?.material ?? order?.material ?? "", shade: appt.extra?.crowns?.shade ?? order?.shade ?? "" };
}

/**
 * ما يُنسخ إلى طلب المخبر عند حفظ المادة/اللون: فقط لطلب «انطباع (لم يُرسل)»، لأن ما أُرسل للمخبر لا يتغيّر بصمت.
 * لا يُرجع إلا الحقول التي تغيّرت فعلًا (وقيمة فارغة تمسح)؛ لا تغيير ← undefined.
 */
export function labSyncPatch(order: LabOrder, patch: { material?: ExtraVal; shade?: ExtraVal }): Partial<Pick<LabOrder, "material" | "shade">> | undefined {
  if (order.status !== "impression") return undefined;
  const out: Partial<Pick<LabOrder, "material" | "shade">> = {};
  for (const k of ["material", "shade"] as const) {
    const v = patch[k];
    if (v === undefined) continue;
    const next = typeof v === "string" ? v.trim() : "";
    if (next !== (order[k] ?? "").trim()) out[k] = next || undefined;
  }
  return Object.keys(out).length ? out : undefined;
}

/** تنبيه لطلب أُرسل للمخبر وتختلف مواصفاته عمّا في الجلسة (وإلا undefined) */
export function labLockedNote(order: LabOrder | undefined, spec: { material: string; shade: string }): string | undefined {
  if (!order || order.status === "impression") return undefined;
  const differs = spec.material.trim() !== (order.material ?? "").trim() || spec.shade.trim() !== (order.shade ?? "").trim();
  if (!differs) return undefined;
  return `الطلب أُرسل للمخبر بـ«${labSpecText(order) || "بلا مواصفات"}»؛ تغييرها هنا لا يغيّره.`;
}

/** وصف قصير لحالة طلب المخبر في البطاقة */
export const labTargetLine = (o: LabOrder, status: string): string => `${o.work}${o.tooth ? ` • سن ${o.tooth}` : ""} — ${status}`;

// ───────────────────────────── الزرع والتقويم (الدفعة 5)

/** عزوم شائعة تُختار بضغطة (والنص حر) */
export const TORQUES = [20, 25, 30, 35, 40, 45].map((n) => `${n} Ncm`);

export type FillItem = { key: string; value: string | number; label: string };

const empty = (v: unknown): boolean => v === undefined || v === null || String(v).trim() === "";

/**
 * «قالب من آخر جلسة»: الحقول الفارغة فقط التي لها قيمة مذكورة في `remembered` (نفس مصدر قالب نموذج الموعد).
 * التقويم: السلك والمطاطات والفترة. الزرع: النظام، والقياس إن كانت المرحلة جراحة أو لم تُحدَّد.
 * لا يمسّ حقلًا مكتوبًا أبدًا؛ لا شيء ناقص ← قائمة فارغة.
 */
export function fillFromLast(type: "ortho" | "implant", cur: Record<string, unknown> | undefined, mem: Remembered): FillItem[] {
  const c = cur ?? {};
  const out: FillItem[] = [];
  if (type === "ortho") {
    if (empty(c.wire) && mem.wire) out.push({ key: "wire", value: mem.wire, label: `السلك ${mem.wire}` });
    if (empty(c.elastics) && mem.elastics) out.push({ key: "elastics", value: mem.elastics, label: `المطاطات ${mem.elastics}` });
    if (empty(c.nextWeeks) && mem.nextWeeks) out.push({ key: "nextWeeks", value: mem.nextWeeks, label: `بعد ${mem.nextWeeks} أسابيع` });
  } else {
    if (empty(c.system) && mem.system) out.push({ key: "system", value: mem.system, label: `النظام ${mem.system}` });
    if (empty(c.size) && mem.size && (empty(c.stage) || c.stage === "جراحة")) out.push({ key: "size", value: mem.size, label: `القياس ${mem.size}` });
  }
  return out;
}

/** السلك التالي في التسلسل بعد آخر سلك استُعمل (إن عُرف وكان غير السلك الحالي) */
export function nextWireAfter(lastWire: string | undefined, current: string | undefined): string | undefined {
  const n = wireProgress(lastWire)?.next;
  return n && n !== current ? n : undefined;
}

/** ما يُملأ دفعة واحدة كحزمة حفظ */
export const fillPatch = (items: FillItem[]): Record<string, string | number> => Object.fromEntries(items.map((i) => [i.key, i.value]));
