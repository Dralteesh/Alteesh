/**
 * دفعة pedo-eruption (د7): تتبّع بزوغ الأسنان وتفريغ مخطط اللبنية عند سقوط السنّ.
 * دوال نقية بلا React ولا مخازن. شكل البيانات: حقل اختياري واحد `Patient.eruption` (انظر `ToothEruption`)،
 * وسقوط السنّ اللبني يضبط حالته «مفقود» في المخطط الموجود أصلًا (فيظهر فارغًا بخط مشطوب)، وحالته السابقة محفوظة للتراجع.
 * الأعمار متوسطات تقريبية للتوجيه فقط، والقرار السريري للطبيب.
 */
import type { Patient, ToothEruption, ToothStatus } from "@/types";

/** سنّ لبني (FDI 51–55، 61–65، 71–75، 81–85) */
export const isPrimaryCode = (c: string): boolean => /^[5-8][1-5]$/.test(c);
/** سنّ دائم (FDI 11–18، 21–28، 31–38، 41–48) */
export const isPermanentCode = (c: string): boolean => /^[1-4][1-8]$/.test(c);

/** الدائم الذي يخلف السنّ اللبني (51→11 … 54→14 و55→15) */
export const successorOf = (primary: string): string | undefined => (isPrimaryCode(primary) ? `${Number(primary[0]) - 4}${primary[1]}` : undefined);
/** اللبني الذي يسبق السنّ الدائم (11→51 …)؛ الأرحاء الدائمة 16–18 بلا سابق */
export const predecessorOf = (permanent: string): string | undefined => (isPermanentCode(permanent) && Number(permanent[1]) <= 5 ? `${Number(permanent[0]) + 4}${permanent[1]}` : undefined);

type Range = [number, number];
const upperOf = (c: string) => c[0] === "1" || c[0] === "2" || c[0] === "5" || c[0] === "6";

/** سقوط الأسنان اللبنية: متوسط العمر بالسنوات (من–إلى) حسب موضع السنّ (1 قاطع مركزي … 5 رحى ثانية) */
const SHED: Record<string, Range> = { "1": [6, 7], "2": [7, 8], "3": [9, 12], "4": [9, 11], "5": [10, 12] };

/** بزوغ الأسنان الدائمة: [علوي, سفلي] حسب الموضع (1 قاطع مركزي … 8 رحى العقل) */
const ERUPT: Record<string, [Range, Range]> = {
  "1": [[7, 8], [6, 7]],
  "2": [[8, 9], [7, 8]],
  "3": [[11, 12], [9, 10]],
  "4": [[10, 11], [10, 12]],
  "5": [[10, 12], [11, 12]],
  "6": [[6, 7], [6, 7]],
  "7": [[12, 13], [11, 13]],
  "8": [[17, 21], [17, 21]],
};

export const shedRange = (primary: string): Range | undefined => (isPrimaryCode(primary) ? SHED[primary[1]] : undefined);
export const eruptRange = (permanent: string): Range | undefined => (isPermanentCode(permanent) ? ERUPT[permanent[1]]?.[upperOf(permanent) ? 0 : 1] : undefined);

const hasStatus = (s: ToothStatus | undefined) => s !== undefined;

// ───────────────────────────── التسجيل (يُرجع تعديلًا للمريض أو null إن لم يتغيّر شيء)

export type EruptionPatch = Pick<Patient, "teeth" | "eruption">;

/** سقط سنّ لبني: يُفرَّغ في المخطط (حالة «مفقود») ويُحفظ ما كان عليه للتراجع */
export function markShed(p: Pick<Patient, "teeth" | "eruption">, code: string, on: string): EruptionPatch | null {
  if (!isPrimaryCode(code) || p.eruption?.[code]?.kind === "shed") return null;
  const teeth = { ...p.teeth };
  const rec: ToothEruption = { kind: "shed", on };
  // نحتفظ بحالته السابقة (حشوة، تسوّس...) إلا إن كان مسجّلًا «مفقودًا» أصلًا
  if (hasStatus(teeth[code]) && teeth[code] !== "missing") rec.prev = teeth[code];
  teeth[code] = "missing";
  return { teeth, eruption: { ...(p.eruption ?? {}), [code]: rec } };
}

/** تراجع عن سقوط سنّ لبني: تعود حالته السابقة (أو سليم) ويُحذف السجل */
export function undoShed(p: Pick<Patient, "teeth" | "eruption">, code: string): EruptionPatch | null {
  const rec = p.eruption?.[code];
  if (!rec || rec.kind !== "shed") return null;
  const teeth = { ...p.teeth };
  if (rec.prev) teeth[code] = rec.prev;
  else delete teeth[code];
  const eruption = { ...(p.eruption ?? {}) };
  delete eruption[code];
  return { teeth, eruption };
}

/** بزغ سنّ دائم (لا يمسّ حالته في المخطط) */
export function markErupted(p: Pick<Patient, "teeth" | "eruption">, code: string, on: string): EruptionPatch | null {
  if (!isPermanentCode(code) || p.eruption?.[code]?.kind === "erupted") return null;
  return { teeth: p.teeth, eruption: { ...(p.eruption ?? {}), [code]: { kind: "erupted", on } } };
}

export function undoErupted(p: Pick<Patient, "teeth" | "eruption">, code: string): EruptionPatch | null {
  if (p.eruption?.[code]?.kind !== "erupted") return null;
  const eruption = { ...(p.eruption ?? {}) };
  delete eruption[code];
  return { teeth: p.teeth, eruption };
}

/** هل سقط هذا السنّ اللبني (مسجّلًا)؟ تُخفى هذه الأسنان من قوائم «المشاكل» فسقوطها طبيعي */
export const isShed = (p: Pick<Patient, "eruption">, code: string): boolean => p.eruption?.[code]?.kind === "shed";

// ───────────────────────────── الحالة والتنبيهات

const monthsBetween = (a: string, b: string): number => {
  let m = (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
  if (Number(b.slice(8, 10)) < Number(a.slice(8, 10))) m -= 1;
  return m;
};

/** أشهر انتظار بزوغ البديل بعد سقوط السنّ اللبني قبل التنبيه (يختلف من طفل لآخر، فالتنبيه توجيهي فقط) */
export const DELAY_MONTHS = 6;

export type ShedRow = { code: string; on: string; successor: string; successorErupted: boolean; months: number };
export type EruptionStatus = {
  /** عمر تقريبي بالسنوات (من سنة الميلاد) أو undefined */
  age?: number;
  shed: ShedRow[];
  erupted: { code: string; on: string }[];
  /** سقط سنّه اللبني ولم يُسجَّل بزوغ بديله بعد مرور DELAY_MONTHS */
  delayed: ShedRow[];
  /** أسنان لبنية في نافذة سقوطها المعتادة لعمر المريض ولم تسقط بعد */
  sheddingNow: string[];
  /** أسنان دائمة في نافذة بزوغها المعتادة لعمر المريض ولم يُسجَّل بزوغها */
  eruptingNow: string[];
};

const byCode = (a: string, b: string) => Number(a) - Number(b);

/**
 * حالة البزوغ الآن. القوائم التوجيهية (`sheddingNow`/`eruptingNow`) تُحسب من العمر فقط إن عُرفت سنة الميلاد
 * والمريض دون 14 سنة؛ وما سُجّل سقوطه أو بزوغه يُستبعد منها.
 */
export function eruptionStatus(p: Pick<Patient, "birthYear" | "eruption" | "teeth">, today: string): EruptionStatus {
  const rec = p.eruption ?? {};
  const shed: ShedRow[] = Object.entries(rec)
    .filter(([c, r]) => r.kind === "shed" && isPrimaryCode(c))
    .map(([code, r]) => {
      const successor = successorOf(code)!;
      return { code, on: r.on, successor, successorErupted: rec[successor]?.kind === "erupted", months: Math.max(0, monthsBetween(r.on, today)) };
    })
    .sort((a, b) => byCode(a.code, b.code));
  const erupted = Object.entries(rec)
    .filter(([c, r]) => r.kind === "erupted" && isPermanentCode(c))
    .map(([code, r]) => ({ code, on: r.on }))
    .sort((a, b) => byCode(a.code, b.code));
  const age = p.birthYear ? Number(today.slice(0, 4)) - p.birthYear : undefined;
  const st: EruptionStatus = { age, shed, erupted, delayed: shed.filter((s) => !s.successorErupted && s.months >= DELAY_MONTHS), sheddingNow: [], eruptingNow: [] };
  if (age === undefined || age < 0 || age >= 14) return st;
  const primaries = ["5", "6", "7", "8"].flatMap((q) => [1, 2, 3, 4, 5].map((n) => `${q}${n}`));
  st.sheddingNow = primaries.filter((c) => {
    const r = shedRange(c)!;
    return age >= r[0] && age <= r[1] && !isShed(p, c) && p.teeth[c] !== "missing" && p.teeth[c] !== "extraction";
  });
  const permanents = ["1", "2", "3", "4"].flatMap((q) => [1, 2, 3, 4, 5, 6, 7].map((n) => `${q}${n}`));
  st.eruptingNow = permanents.filter((c) => {
    const r = eruptRange(c)!;
    return age >= r[0] && age <= r[1] && rec[c]?.kind !== "erupted";
  });
  return st;
}

/** وصف الفترة المعتادة: «6–7 سنوات» */
export const rangeText = (r: Range): string => `${r[0]}–${r[1]} سنوات`;

/** هل في هذا المريض ما يستحق عرض بطاقة البزوغ؟ (طفل أو مخطط لبني/مختلط أو سُجّل فيه شيء) */
export const showEruption = (p: Pick<Patient, "birthYear" | "eruption">, dentition: "primary" | "mixed" | "permanent"): boolean => dentition !== "permanent" || (!!p.eruption && Object.keys(p.eruption).length > 0);
