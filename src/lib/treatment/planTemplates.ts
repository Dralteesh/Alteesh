/**
 * المرحلة 3 — قوالب خطط العلاج (دوال نقية، بلا React ولا مخازن).
 *  1) قوالب شخصية: «حفظ كقالب» من خطة موجودة ثم تطبيقها على أي مريض (تُنشئ خطة جديدة).
 *  2) قوالب جاهزة بالنطاق: «الفم كاملاً / الفك العلوي / الفك السفلي» + إجراء يختاره الطبيب ← بند لكل سنّ.
 *     لا محتوى طبي مفروض: الإجراء والسعر من الطبيب وقائمة الأسعار، والقالب يحدّد الأسنان فقط.
 * القواعد: بند لكل سنّ (كباقي الخطط)، لا خصم ولا حالة إنجاز في القالب، السنّ «المفقود» في مخطط المريض يُتخطّى.
 */
import { LOWER_PRIMARY, LOWER_TEETH, UPPER_PRIMARY, UPPER_TEETH } from "@/constants/clinic";
import { itemTeeth, priceForProcedure } from "@/lib/treatment/clinicLink";
import { parseRest } from "@/lib/treatment/healing";
import { uniqueName } from "@/lib/treatment/templates";
import type { Patient, PlanItem, PlanTemplate, PlanTemplateItem, TreatmentPlan } from "@/types";
import type { PriceItem } from "@/types/extras";

export type NewPlanItem = Omit<PlanItem, "id" | "done" | "sessionId">;

// ── قوالب شخصية
/** قالب من خطة: كل بنودها (المنجزة وغير المنجزة) بإجراءاتها وأسنانها وتكلفتها الإجمالية قبل الخصم. null إن لم يصلح */
export function templateFromPlan(id: string, name: string, plan: Pick<TreatmentPlan, "title" | "items">, existing: { name: string }[]): PlanTemplate | null {
  const items: PlanTemplateItem[] = [];
  for (const it of plan.items) {
    const procedure = it.procedure.trim();
    if (!procedure) continue;
    const teeth = itemTeeth(it);
    items.push({ procedure, ...(teeth.length ? { teeth } : {}), cost: Math.max(0, Number(it.cost) || 0), ...(it.rest ? { rest: it.rest } : {}) });
  }
  if (!items.length) return null;
  return { id, name: uniqueName(name.trim() || plan.title, existing), items };
}

/** بنود خطة جديدة من قالب: سنّ واحد لكل بند. التكلفة المحفوظة إن وُجدت وإلا من قائمة الأسعار الحالية */
export function itemsFromTemplate(t: PlanTemplate, priceList: PriceItem[], usdRate: number): NewPlanItem[] {
  const out: NewPlanItem[] = [];
  for (const it of t.items) {
    const cost = it.cost > 0 ? it.cost : priceForProcedure(it.procedure, priceList, usdRate);
    const teeth = it.teeth?.length ? it.teeth : [undefined];
    // الراحة بعد «الجلسة» كلها: تُوضع على آخر بند من أسنان البند الواحد (انظر healing.ts)
    teeth.forEach((tooth, i) => out.push({ procedure: it.procedure, tooth, teeth: tooth ? [tooth] : undefined, cost, ...(it.rest && i === teeth.length - 1 ? { rest: it.rest } : {}) }));
  }
  return out;
}

// ── قوالب جاهزة بالنطاق
export type ArchScope = "full" | "upper" | "lower";
export const ARCH_SCOPES: { id: ArchScope; label: string }[] = [
  { id: "full", label: "الفم كاملاً" },
  { id: "upper", label: "الفك العلوي" },
  { id: "lower", label: "الفك السفلي" },
];
export const archLabel = (s: ArchScope): string => ARCH_SCOPES.find((x) => x.id === s)?.label ?? "";

const WISDOM = new Set(["18", "28", "38", "48"]);

/**
 * أسنان النطاق (FDI) بترتيب ثابت. رحى العقل مستبعدة افتراضيًا (`wisdom: true` لتضمينها).
 * الأسنان المختلطة ترجع null: لا يمكن تخمين أي الأسنان بزغت، فيحدّدها الطبيب يدويًا.
 */
export function archTeeth(scope: ArchScope, dentition: Patient["dentition"], opts?: { wisdom?: boolean }): string[] | null {
  if (dentition === "mixed") return null;
  const primary = dentition === "primary";
  const upper = primary ? UPPER_PRIMARY : UPPER_TEETH;
  const lower = primary ? LOWER_PRIMARY : LOWER_TEETH;
  const pick = scope === "upper" ? upper : scope === "lower" ? lower : [...upper, ...lower];
  const sorted = [...pick].sort((a, b) => Number(a) - Number(b));
  return primary || opts?.wisdom ? sorted : sorted.filter((t) => !WISDOM.has(t));
}

/** بنود إجراء واحد على نطاق: تتخطّى الأسنان المفقودة في مخطط المريض وتُرجع المتخطّاة للإبلاغ */
export function archItems(
  scope: ArchScope,
  procedure: string,
  patient: Pick<Patient, "teeth" | "dentition">,
  priceList: PriceItem[],
  usdRate: number,
  opts?: { wisdom?: boolean },
): { items: NewPlanItem[]; skipped: string[] } | null {
  const proc = procedure.trim();
  const all = archTeeth(scope, patient.dentition, opts);
  if (!proc || !all) return null;
  const skipped = all.filter((t) => patient.teeth?.[t] === "missing");
  const use = all.filter((t) => patient.teeth?.[t] !== "missing");
  const cost = priceForProcedure(proc, priceList, usdRate);
  return { items: use.map((t) => ({ procedure: proc, tooth: t, teeth: [t], cost })), skipped };
}

// ── حماية من بيانات تالفة (مزامنة ناقصة / نسخة قديمة)
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export function sanitizePlanTemplates(v: unknown): PlanTemplate[] {
  if (!Array.isArray(v)) return [];
  const out: PlanTemplate[] = [];
  for (const x of v) {
    if (!isObj(x) || typeof x.id !== "string" || typeof x.name !== "string" || !Array.isArray(x.items)) continue;
    const items: PlanTemplateItem[] = [];
    for (const i of x.items as unknown[]) {
      if (!isObj(i) || typeof i.procedure !== "string" || !i.procedure.trim()) continue;
      const teeth = Array.isArray(i.teeth) ? (i.teeth as unknown[]).filter((t): t is string => typeof t === "string" && /^\d{2}$/.test(t)) : [];
      const ru = isObj(i.rest) ? i.rest : undefined;
      const rest = ru && (ru.unit === "d" || ru.unit === "w" || ru.unit === "m") ? parseRest(String(ru.n), ru.unit) : undefined;
      items.push({ procedure: i.procedure.trim(), ...(teeth.length ? { teeth } : {}), cost: Math.max(0, Number(i.cost) || 0), ...(rest ? { rest } : {}) });
    }
    if (items.length) out.push({ id: x.id, name: x.name, items });
  }
  return out;
}

/** سطر وصف للقالب: «5 بنود • حشوة، تاج» */
export function templateSummary(t: PlanTemplate): string {
  const procs = [...new Set(t.items.map((i) => i.procedure))];
  const n = t.items.reduce((a, i) => a + Math.max(1, i.teeth?.length ?? 0), 0);
  return `${n} بند • ${procs.slice(0, 3).join("، ")}${procs.length > 3 ? "…" : ""}`;
}
