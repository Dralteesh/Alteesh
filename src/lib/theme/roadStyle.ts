import { DEFAULT_PROCEDURES } from "@/constants/clinic";
import { mix } from "@/lib/theme/color";
import { matchProcedure } from "@/lib/treatment/procedures";
import type { ProcedureDef, ProcedureIcon, ShiftType } from "@/types";

/** ألوان الكبسولات من شعار التطبيق؛ المناوبة وعيادة المشفى تبقيان بلونهما المميز (لون المكان) */
const LOGO: Record<string, [string, string]> = {
  appointment: ["#0C6CB4", "#0A9AAE"],
  private: ["#087F93", "#0AA6A6"],
  personal: ["#3D6E8F", "#4A8FA8"],
};

/** خيارات التعديل (كلها غامقة بما يكفي للنص الأبيض) */
export const CAPSULE_SWATCHES = ["#0C6CB4", "#0A9AAE", "#083A66", "#0F766E", "#3A7F4F", "#6D28D9", "#BE185D", "#C2410C", "#475569"];

export type CapsuleKey = "appointment" | ShiftType;

/** الأولوية: اختيارك للكبسولة، ثم لون المكان الذي غيّرته سابقًا، ثم ألوان الشعار */
export function capsuleColors(
  key: CapsuleKey,
  roadColors: Record<string, string> | undefined,
  typeColors: Partial<Record<ShiftType, string>> | undefined,
  typeHex?: string,
): [string, string] {
  const picked = roadColors?.[key] ?? (key === "appointment" ? undefined : typeColors?.[key]);
  if (picked) return [picked, mix(picked, "#FFFFFF", 0.18)];
  const logo = LOGO[key];
  if (logo) return logo;
  const hex = typeHex ?? "#0C6CB4";
  return [hex, hex];
}

/** أسماء شائعة لا يغطيها الكتالوج، حتى لا تأخذ كلها شعار الكشف */
const EXTRA: [RegExp, string][] = [
  [/ضماد|وتد|حشوة قنوي|لب/, "p-rct"],
  [/خياط|جراح|قطع ذروة|خراج/, "p-extraction"],
  [/طبع|بدلة|وجه|اوفرلي|إنليه|انليه/, "p-crown"],
];

/** شعار الإجراء: من كتالوج المستخدم، ثم الكتالوج الأساسي، ثم الأسماء الشائعة */
export function roadIcon(name: string | undefined, list: ProcedureDef[], lineOnly = false): ProcedureIcon {
  const own = matchProcedure(name, list);
  // في النمط الخطي لا تُعرض صور المعرض الملوّنة
  if (own && own.icon.kind !== "ionicon" && !(lineOnly && own.icon.kind === "image")) return own.icon;
  const base = matchProcedure(name, DEFAULT_PROCEDURES);
  if (base) return base.icon;
  const extra = EXTRA.find(([re]) => re.test(name ?? ""));
  const found = extra && DEFAULT_PROCEDURES.find((p) => p.id === extra[1]);
  return found ? found.icon : (lineOnly && own?.icon.kind === "image" ? undefined : own?.icon) ?? { kind: "asset", key: "exam" };
}
