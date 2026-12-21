import type { Patient, Priority, ShiftType } from "@/types";
import { type SmartKind, type SmartIntent } from "./types";
import { pad, iso, plusDays, normAr, type Hit, cut, find } from "./text";
import { PROCEDURES, STOP } from "./tables";
import { extractTime } from "./time";
import { extractDate } from "./date";
export type { SmartKind, SmartIntent } from "./types";
export { normAr } from "./text";

function detectKind(t: string): SmartKind | null {
  if (/(?:^| )(?:منبه|نبهني|ايقظني|صحيني|رنه|رنين)(?= |$)/.test(t)) return "alarm";
  if (/(?:^| )(?:ملاحظه|دون|دوّن|سجل ملاحظه|فكره)(?= |$)/.test(t)) return "note";
  if (/(?:^| )(?:مهمه|ذكرني|تذكير|تذكرني|لا تنسني|لا انسي|اتذكر|لازم|يجب|علي ان)(?= |$)/.test(t)) return "task";
  if (/(?:^| )(?:موعد|حجز|احجز|مراجعه|مريض|مريضه|كشف)(?= |$)/.test(t)) return "appointment";
  if (/(?:^| )(?:دوام|مناوبه|محاضره|اجتماع|دوره|ورشه|مؤتمر|مناوبة)(?= |$)/.test(t)) return "event";
  return null;
}

/** أقرب مريض لاسم مذكور في النص: يطابق كل كلمات الاسم أو الاسم الأول إن كان وحيدًا */
export function matchPatient(t: string, patients: Patient[]): { patient: Patient; hit: Hit } | null {
  const words = t.split(" ").filter(Boolean);
  const normPatients = patients.map((p) => ({ p, n: normAr(p.name), toks: normAr(p.name).split(" ").filter(Boolean) }));
  // 1) الاسم كاملًا كعبارة متصلة
  let best: { p: Patient; len: number; idx: number } | null = null;
  for (const { p, n } of normPatients) {
    if (n.length < 2) continue;
    const idx = t.indexOf(n);
    if (idx >= 0 && (idx === 0 || t[idx - 1] === " ") && (!best || n.length > best.len)) best = { p, len: n.length, idx };
  }
  if (best) return { patient: best.p, hit: { start: best.idx, end: best.idx + best.len } };

  // 2) الاسم الأول (وربما الأب) إن طابق مريضًا واحدًا فقط
  const after = t.match(/(?:^| )(?:مع|للمريض|للمريضه|المريض|المريضه|عند|ل)\s*([^\s]+)(?:\s+([^\s]+))?/);
  const cands = after ? [after[1], after[2]].filter(Boolean) : words;
  for (const first of cands) {
    if (!first || first.length < 2 || STOP.has(first)) continue;
    const hits = normPatients.filter(({ toks }) => toks.includes(first));
    if (hits.length === 1) {
      const idx = t.indexOf(first);
      return { patient: hits[0].p, hit: { start: idx, end: idx + first.length } };
    }
  }
  return null;
}

const CMD = new Set([
  "ذكرني", "تذكرني", "نبهني", "ايقظني", "صحيني", "اضف", "اضافه", "اضيف", "سجل", "اريد", "ابي", "ابغى", "بدي", "لو", "سمحت",
  "رجاء", "من فضلك", "موعد", "حجز", "احجز", "مهمه", "منبه", "تذكير", "مهم", "عاجل", "ضروري", "بسرعه", "اولويه", "جدا",
]);
const NOTE_CMD = new Set(["ملاحظه", "دون", "فكره", "سجل", "اضف", "اضافه", "اكتب"]);
const EDGE = new Set(["ان", "ب", "ل", "و", "في", "على", "الى", "من", "مع", "بعد", "قبل", "عند", "يوم", "الساعه", "ساعه", "ال"]);

/** يبني العنوان من الكلمات المتبقية مع إبقاء الكتابة الأصلية (بهمزاتها) */
function cleanTitle(restNorm: string, originalTokens: string[], normTokens: string[], kind: SmartKind): string {
  const restTokens = restNorm.split(" ").filter(Boolean);
  const drop = kind === "note" ? NOTE_CMD : CMD;
  const keep: string[] = [];
  let j = 0;
  for (const rt of restTokens) {
    // مواءمة بالترتيب مع الكلمات الأصلية
    while (j < normTokens.length && normTokens[j] !== rt) j++;
    const orig = j < normTokens.length ? originalTokens[j] : rt;
    j++;
    if (drop.has(rt)) continue;
    keep.push(orig);
  }
  const isEdge = (w: string) => EDGE.has(normAr(w));
  while (keep.length && isEdge(keep[0])) keep.shift();
  while (keep.length && isEdge(keep[keep.length - 1])) keep.pop();
  return keep.join(" ").replace(/^[:\-–—\s]+/, "").trim();
}

const KIND_LABEL: Record<SmartKind, string> = {
  task: "مهمة",
  alarm: "منبّه",
  note: "ملاحظة",
  appointment: "موعد عيادة",
  event: "حدث",
};
export const smartKindLabel = (k: SmartKind) => KIND_LABEL[k];

/**
 * يفسّر جملة حرة. يعيد null إن كانت فارغة.
 * patients: لمطابقة اسم المريض في المواعيد.
 */
export function parseSmart(raw: string, now: Date, patients: Patient[] = []): SmartIntent | null {
  const original = raw.trim();
  if (!original) return null;
  let t = normAr(original);
  if (!t) return null;

  let kind = detectKind(t);
  const prio: Priority | undefined = /(?:^| )(?:مهم|مهمه جدا|عاجل|ضروري|بسرعه|اولويه)(?= |$)/.test(t) ? "high" : undefined;

  const timeRes = extractTime(t, now, kind);
  let rest = t;
  const hits: Hit[] = [];
  if (timeRes) hits.push(...timeRes.hits);
  const dateRes = extractDate(t, now, timeRes?.time ?? null);
  if (dateRes) hits.push(...dateRes.hits);
  // تصحيح تداخل المواضع: نقصّ من الأطراف الأخيرة أولًا ونتجاهل المتداخل
  const clean: Hit[] = [];
  for (const h of [...hits].sort((a, b) => a.start - b.start)) {
    if (clean.length && h.start < clean[clean.length - 1].end) continue;
    clean.push(h);
  }
  rest = cut(t, clean);

  // مدة: «لمدة 45 دقيقة» / «ساعة ونصف»
  let durationMin: number | undefined;
  const dur = find(rest, /(?:^| )(?:لمده|مده) (\d+) (دقيقه|دقائق|ساعه|ساعات)(?= |$)/);
  if (dur) {
    const n = Number(dur.m[1]);
    durationMin = /ساع/.test(dur.m[2]) ? n * 60 : n;
    rest = cut(rest, [dur.hit]);
  }

  // مطابقة المريض
  let patient: Patient | undefined;
  const pm = matchPatient(rest, patients);
  if (pm && (kind === "appointment" || kind === null)) {
    patient = pm.patient;
    rest = cut(rest, [pm.hit]);
    if (kind === null) kind = "appointment";
  }

  // الإجراء المذكور
  let procedure: string | undefined;
  for (const p of [...PROCEDURES].sort((a, b) => b.length - a.length)) {
    const f = find(rest, new RegExp(`(?:^| )${p}(?= |$)`));
    if (f) {
      procedure = p === "حشو" ? "حشوة" : p === "خلع" ? "قلع" : p;
      if (kind === "appointment") rest = cut(rest, [f.hit]);
      if (kind === null && patient) kind = "appointment";
      break;
    }
  }

  // اختيار النوع الافتراضي
  if (!kind) {
    if (timeRes && !timeRes.relative && dateRes) kind = "event";
    else if (timeRes && !dateRes) kind = "event";
    else if (dateRes) kind = "task";
    else kind = "task";
  }

  // ضبط الوقت إن كان المنبّه بلا إشارة فترة (أُخذ منها افتراض الصباح في extractTime عبر kind السابق)
  // إعادة حساب الوقت إن تغيّر النوع إلى منبّه بعد الاستخراج
  let time = timeRes?.time;
  if (timeRes && kind === "alarm" && !timeRes.relative) {
    const again = extractTime(t, now, "alarm");
    if (again) time = again.time;
  }

  const today = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  let date = dateRes?.date ?? today;

  // وقت اليوم الماضي دون ذكر تاريخ ← الغد (للمنبّه والتذكير فقط)
  if (!dateRes && time && (kind === "alarm" || kind === "task") && !timeRes?.relative) {
    const nowStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    if (time <= nowStr) date = iso(plusDays(new Date(now.getFullYear(), now.getMonth(), now.getDate()), 1));
  }
  if (timeRes?.relative) date = iso(timeRes.relative);

  const repeatDays: number[] | undefined =
    kind === "alarm" && dateRes?.daily ? [0, 1, 2, 3, 4, 5, 6] : kind === "alarm" && dateRes?.weekly !== undefined ? [dateRes.weekly] : undefined;

  // العنوان
  const originalTokens = original.replace(/[،,؛;؟?!]/g, " ").replace(/:(?=\s|$)/g, " ").split(/\s+/).filter(Boolean);
  const normTokens = originalTokens.map((w) => normAr(w));
  let title = cleanTitle(rest, originalTokens, normTokens, kind);
  if (kind === "appointment") {
    title = patient ? patient.name : title;
  } else if (!title) {
    title = kind === "alarm" ? "منبّه" : kind === "event" ? "حدث" : kind === "note" ? "ملاحظة" : "مهمة";
  }

  let eventType: ShiftType | undefined;
  if (kind === "event") {
    if (/(?:دوام|مناوبه|مشفي|مستشفي|مشفى)/.test(t)) eventType = "hospital";
    else if (/(?:عياده|مرضي)/.test(t)) eventType = "private";
    else eventType = "personal";
  }

  if (kind === "appointment" && !durationMin) durationMin = 30;
  if (kind === "event" && !durationMin) durationMin = 60;

  // الثقة
  let confidence = 0.4;
  if (detectKind(t)) confidence += 0.2;
  if (time) confidence += 0.15;
  if (dateRes) confidence += 0.1;
  if (kind === "appointment") confidence += patient ? 0.15 : -0.1;
  confidence = Math.max(0.1, Math.min(0.99, confidence));

  return {
    kind,
    title,
    date,
    dateExplicit: !!dateRes || !!timeRes?.relative,
    time,
    durationMin,
    priority: prio,
    patientId: patient?.id,
    patientName: patient?.name,
    procedure,
    eventType,
    repeatDays,
    confidence,
  };
}
