/**
 * نسخة احتياطية مستقلة لصور المرضى (لا تدخل النسخة الاحتياطية العادية لأن حجمها كبير).
 * الفكرة: تُقسَّم الصور إلى أجزاء بحجم محدود، كل جزء ملف مشفّر بكلمة مرور (نفس صيغة cryptoText.ts)،
 * فلا يحتاج الهاتف لحمل كل الصور في الذاكرة دفعة واحدة، ويُستعاد كل جزء على حدة. الاستعادة تدمج ولا تمسح.
 * هذا الملف منطق نقي (التقسيم والتحقق والدمج) + غلاف التشفير؛ قراءة الصور وكتابتها في patientPhotos.ts.
 */
import { decryptBackupText, encryptBackupText } from "@/lib/cryptoText";
import { isPhotoKind, isPhotoType, isSafePhotoId, type PatientPhoto } from "@/lib/photoModel";

export const PHOTO_BACKUP_APP = "dentist-planner-photos";
export const PHOTO_BACKUP_VERSION = 1;
/** الحد الأعلى لحجم الصور الخام في الجزء الواحد (بعد base64 والتشفير يكبر الملف نحو 1.4×) */
export const PHOTO_PART_BYTES = 4 * 1024 * 1024;
/** سقف أمان عند القراءة: نرفض أجزاءً تدّعي أكثر من هذا */
const MAX_PHOTOS_PER_PART = 400;
const MAX_B64 = 12 * 1024 * 1024;

export type PhotoPartEntry = { meta: PatientPhoto; full: string; thumb: string };
export type PhotoPart = {
  app: typeof PHOTO_BACKUP_APP;
  version: number;
  /** معرّف عملية التصدير، يجمع أجزاءها */
  exportId: string;
  part: number;
  of: number;
  createdAt: string;
  photos: PhotoPartEntry[];
  /** يُملأ عند القراءة فقط: عدد الصور الفاسدة التي تُجوهلت */
  dropped?: number;
};

/** يقسّم الصور (بترتيبها) إلى مجموعات لا يتجاوز مجموع حجمها الحد؛ صورة أكبر من الحد تأخذ جزءًا وحدها */
export function planParts(items: { id: string; bytes: number }[], maxBytes: number = PHOTO_PART_BYTES): string[][] {
  const parts: string[][] = [];
  let cur: string[] = [];
  let size = 0;
  for (const it of items) {
    const b = Math.max(0, it.bytes || 0);
    if (cur.length && size + b > maxBytes) {
      parts.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(it.id);
    size += b;
  }
  if (cur.length) parts.push(cur);
  return parts;
}

export const partFileName = (dateISO: string, part: number, of: number) => `dp-photos-${dateISO}-part${part}of${of}.dpphotos`;

/** يشفّر جزءًا بكلمة مرور (نص يُكتب في ملف) */
export function sealPart(part: PhotoPart, password: string): string {
  return encryptBackupText(JSON.stringify(part), password);
}

export type OpenPartResult = { ok: true; part: PhotoPart } | { ok: false; error: string };

/** يفك التشفير ويتحقق من البنية. أي خلل يعيد رسالة واضحة ولا يرمي */
export function openPart(fileText: string, password: string): OpenPartResult {
  const dec = decryptBackupText(fileText, password);
  if (!dec.ok) return { ok: false, error: dec.error };
  return parsePart(dec.plain);
}

const isB64 = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.length <= MAX_B64 && /^[A-Za-z0-9+/]+={0,2}$/.test(s);

export function parsePart(plain: string): OpenPartResult {
  let j: unknown;
  try {
    j = JSON.parse(plain);
  } catch {
    return { ok: false, error: "الملف ليس نسخة صور صالحة." };
  }
  const o = j as Partial<PhotoPart> | null;
  if (!o || o.app !== PHOTO_BACKUP_APP) return { ok: false, error: "هذا ليس ملف نسخة صور (ربما هو نسخة احتياطية عادية)." };
  if (typeof o.version !== "number" || o.version > PHOTO_BACKUP_VERSION) return { ok: false, error: "نسخة الصور أحدث من هذا التطبيق. حدّث التطبيق أولًا." };
  if (typeof o.exportId !== "string" || !o.exportId || !Number.isInteger(o.part) || !Number.isInteger(o.of) || (o.part as number) < 1 || (o.of as number) < (o.part as number))
    return { ok: false, error: "ترقيم أجزاء النسخة غير صالح." };
  if (!Array.isArray(o.photos) || o.photos.length > MAX_PHOTOS_PER_PART) return { ok: false, error: "محتوى النسخة غير صالح." };
  const photos: PhotoPartEntry[] = [];
  for (const e of o.photos as Partial<PhotoPartEntry>[]) {
    const m = e?.meta as Partial<PatientPhoto> | undefined;
    if (!m || !isSafePhotoId(m.id) || typeof m.patientId !== "string" || !m.patientId || !isPhotoKind(m.kind) || typeof m.takenAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(m.takenAt))
      continue; // صورة فاسدة: نتجاوزها ولا نُسقط الجزء كله
    if (!isB64(e?.full) || !isB64(e?.thumb)) continue;
    photos.push({
      meta: {
        id: m.id,
        patientId: m.patientId,
        kind: m.kind,
        takenAt: m.takenAt,
        sessionId: typeof m.sessionId === "string" ? m.sessionId : undefined,
        apptId: typeof m.apptId === "string" ? m.apptId : undefined,
        paymentId: typeof m.paymentId === "string" ? m.paymentId : undefined,
        type: isPhotoType(m.type) ? m.type : undefined,
        tooth: typeof m.tooth === "string" ? m.tooth.slice(0, 6) : undefined,
        caption: typeof m.caption === "string" ? m.caption.slice(0, 200) : undefined,
        scope: typeof m.scope === "string" && m.scope ? m.scope.slice(0, 64) : undefined,
        bytes: Number.isFinite(m.bytes) ? (m.bytes as number) : Math.floor((e.full.length * 3) / 4),
        w: Number.isFinite(m.w) ? (m.w as number) : 0,
        h: Number.isFinite(m.h) ? (m.h as number) : 0,
        createdAt: Number.isFinite(m.createdAt) ? (m.createdAt as number) : 0,
      },
      full: e.full,
      thumb: e.thumb,
    });
  }
  return { ok: true, part: { app: PHOTO_BACKUP_APP, version: o.version, exportId: o.exportId, part: o.part as number, of: o.of as number, createdAt: String(o.createdAt ?? ""), photos, dropped: (o.photos as unknown[]).length - photos.length } };
}

/** هل اكتملت الأجزاء المختارة؟ يمنع الخلط بين عمليتي تصدير ويخبر بالأجزاء الناقصة (الاستعادة تسمح بالناقص مع تحذير) */
export function checkComplete(parts: Pick<PhotoPart, "exportId" | "part" | "of">[]): { complete: boolean; mixed: boolean; missing: number[] } {
  if (!parts.length) return { complete: false, mixed: false, missing: [] };
  const mixed = new Set(parts.map((p) => p.exportId)).size > 1;
  if (mixed) return { complete: false, mixed: true, missing: [] };
  const of = parts[0].of;
  const have = new Set(parts.map((p) => p.part));
  const missing: number[] = [];
  for (let i = 1; i <= of; i++) if (!have.has(i)) missing.push(i);
  return { complete: missing.length === 0, mixed: false, missing };
}

/** ما سيُضاف فعلًا: الصور غير الموجودة (بالمعرّف). الموجودة تُتخطّى ولا تُستبدل أبدًا */
export function mergePlan(existingIds: Set<string>, parts: PhotoPart[]): { add: PhotoPartEntry[]; skipped: number } {
  const seen = new Set(existingIds);
  const add: PhotoPartEntry[] = [];
  let skipped = 0;
  for (const p of parts)
    for (const e of p.photos) {
      if (seen.has(e.meta.id)) skipped++;
      else {
        seen.add(e.meta.id);
        add.push(e);
      }
    }
  return { add, skipped };
}
