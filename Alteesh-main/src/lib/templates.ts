/**
 * قوالب الجلسات والوصفات (دوال نقية، بلا React ولا مخازن). القوالب الشخصية تُنشأ من الطبيب؛ الوصفات الجاهزة حسب العمر في rxCatalog.ts.
 * تطبيق القالب يملأ الحقول فقط: الوصفة تمرّ بعده على فحص الحساسية والتعارض كأي وصفة مكتوبة يدويًا.
 */
import type { PrescriptionLine, RxTemplate, SessionTemplate } from "@/types";

const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/** يضيف نصًا إلى ملاحظات موجودة دون تكراره، بسطر فاصل */
export function appendNotes(cur: string, add: string | undefined): string {
  const a = (add ?? "").trim();
  const c = cur.trim();
  if (!a) return cur;
  if (!c) return a;
  if (norm(c).includes(norm(a))) return cur;
  return `${c}\n${a}`;
}

/** اسم فريد: إن وُجد الاسم أضفنا (2) و(3)… */
export function uniqueName(name: string, existing: { name: string }[]): string {
  const base = name.trim() || "قالب";
  const taken = new Set(existing.map((e) => norm(e.name)));
  if (!taken.has(norm(base))) return base;
  for (let n = 2; ; n++) {
    const cand = `${base} (${n})`;
    if (!taken.has(norm(cand))) return cand;
  }
}

/** اسم مقترح من النص: أول 24 حرفًا من السطر الأول */
export const nameFromText = (s: string): string => s.trim().split("\n")[0].trim().slice(0, 24).trim();

// ── قوالب الجلسات
export function sessionTemplateFrom(id: string, procedure: string, notes: string, existing: SessionTemplate[]): SessionTemplate | null {
  const n = notes.trim();
  if (!n) return null; // قالب بلا ملاحظات لا فائدة منه (الإجراءات لها أزرارها)
  const proc = procedure.trim();
  return { id, name: uniqueName(proc || nameFromText(n), existing), procedure: proc || undefined, notes: n };
}

export function applySessionTemplate(cur: { procedure: string; notes: string }, t: SessionTemplate): { procedure: string; notes: string } {
  return { procedure: t.procedure?.trim() || cur.procedure, notes: appendNotes(cur.notes, t.notes) };
}

// ── قوالب الوصفات
export function cleanLines(lines: PrescriptionLine[]): PrescriptionLine[] {
  return lines.map((l) => ({ drug: l.drug.trim(), dosage: l.dosage.trim() })).filter((l) => l.drug);
}

export function rxTemplateFrom(id: string, lines: PrescriptionLine[], notes: string, existing: RxTemplate[]): RxTemplate | null {
  const clean = cleanLines(lines);
  if (!clean.length) return null;
  const first = clean[0].drug;
  const name = uniqueName(clean.length > 1 ? `${first} +${clean.length - 1}` : first, existing);
  return { id, name, lines: clean, notes: notes.trim() || undefined };
}

/** يضيف أسطر القالب التي ليس دواؤها في الوصفة، ويحذف الأسطر الفارغة تمامًا، ويدمج التعليمات */
export function applyRxTemplate(cur: { lines: PrescriptionLine[]; notes: string }, t: RxTemplate): { lines: PrescriptionLine[]; notes: string; added: number } {
  const kept = cur.lines.filter((l) => l.drug.trim() || l.dosage.trim());
  const have = new Set(kept.map((l) => norm(l.drug)));
  const add = cleanLines(t.lines).filter((l) => !have.has(norm(l.drug)));
  return { lines: [...kept, ...add], notes: appendNotes(cur.notes, t.notes), added: add.length };
}

// ── حماية من بيانات تالفة (مزامنة ناقصة / نسخة قديمة)
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export function sanitizeSessionTemplates(v: unknown): SessionTemplate[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is Record<string, unknown> => isObj(x) && typeof x.id === "string" && typeof x.name === "string" && typeof x.notes === "string")
    .map((x) => ({ id: x.id as string, name: x.name as string, procedure: typeof x.procedure === "string" ? x.procedure : undefined, notes: x.notes as string }));
}

export function sanitizeRxTemplates(v: unknown): RxTemplate[] {
  if (!Array.isArray(v)) return [];
  const out: RxTemplate[] = [];
  for (const x of v) {
    if (!isObj(x) || typeof x.id !== "string" || typeof x.name !== "string" || !Array.isArray(x.lines)) continue;
    const lines = (x.lines as unknown[])
      .filter((l): l is Record<string, unknown> => isObj(l) && typeof l.drug === "string")
      .map((l) => ({ drug: l.drug as string, dosage: typeof l.dosage === "string" ? l.dosage : "" }));
    out.push({ id: x.id, name: x.name, lines: cleanLines(lines), notes: typeof x.notes === "string" ? x.notes : undefined });
  }
  return out;
}
