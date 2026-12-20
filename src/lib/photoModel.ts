/**
 * صور المريض (قبل/بعد/أشعة): منطق نقي بلا اعتماد على React Native، قابل للاختبار.
 * الصور نفسها مشفّرة على الهاتف (lib/patientPhotos.ts)، وهنا الوصف والترتيب والمقارنة فقط.
 */

export type PhotoKind = "before" | "after" | "xray" | "other";

/** أنماط المريض التي تُربط بها الصورة (نفس مفاتيح `PatientTypeKey`؛ معرّفة هنا ليبقى الملف نقيًا بلا اعتماد على غيره) */
export type PhotoType = "ortho" | "crowns" | "implant" | "pedo" | "endo";
export const PHOTO_TYPES: PhotoType[] = ["ortho", "crowns", "implant", "pedo", "endo"];
export const isPhotoType = (v: unknown): v is PhotoType => typeof v === "string" && (PHOTO_TYPES as string[]).includes(v);

export const PHOTO_KINDS: { value: PhotoKind; label: string }[] = [
  { value: "before", label: "قبل" },
  { value: "after", label: "بعد" },
  { value: "xray", label: "أشعة" },
  { value: "other", label: "أخرى" },
];

export const photoKindLabel = (k: PhotoKind): string => PHOTO_KINDS.find((x) => x.value === k)?.label ?? "أخرى";

/** الحد الأطول للصورة بعد التصغير (بكسل) وللمصغّرة في المعرض */
export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_THUMB_SIDE = 256;

/** الأشعة تحتاج دقة أعلى من صور الفم والوجه (تفاصيل الجذور والعظم) فلا تُضغط بنفس القدر */
export const XRAY_MAX_SIDE = 2400;

/** أبعاد وجودة حفظ الصورة حسب نوعها */
export function photoQuality(kind: PhotoKind): { side: number; quality: number } {
  return kind === "xray" ? { side: XRAY_MAX_SIDE, quality: 0.85 } : { side: PHOTO_MAX_SIDE, quality: 0.72 };
}

const PHOTO_BACKUP_EVERY_DAYS = 14;

/** هل يلزم تذكير بنسخة الصور؟ صور موجودة وآخر نسخة قديمة (أكثر من 14 يومًا) أو توجد صور أحدث منها */
export function photoBackupStale(photos: { createdAt: number }[], lastBackupAt: number | undefined, now: number): boolean {
  if (!photos.length) return false;
  if (!lastBackupAt) return true;
  return now - lastBackupAt > PHOTO_BACKUP_EVERY_DAYS * 86_400_000 || photos.some((p) => p.createdAt > lastBackupAt);
}

export type PatientPhoto = {
  id: string;
  patientId: string;
  kind: PhotoKind;
  /** تاريخ التقاط الصورة YYYY-MM-DD */
  takenAt: string;
  /** جلسة مرتبطة (اختياري) */
  sessionId?: string;
  /** الموعد/الزيارة التي التُقطت فيها (اختياري؛ من ورقة إنهاء الزيارة) */
  apptId?: string;
  /** الدفعة التي هذه صورة إيصالها (اختياري) — المرحلة 6 */
  paymentId?: string;
  /** نمط المريض الذي تخصّه الصورة (تقويم، تيجان، زرع، أطفال، عصب) لعرضها في قسم النمط */
  type?: PhotoType;
  /** رقم السن (اختياري) */
  tooth?: string;
  caption?: string;
  /** نطاق البيانات: معرّف العيادة وقت الالتقاط أو غيابه (وضع محلي). يمنع عدّ صور عيادة أخرى «يتيمة» */
  scope?: string;
  /** حجم الصورة الكاملة بالبايت قبل التشفير (للإحصاء وتقسيم النسخة الاحتياطية) */
  bytes: number;
  w: number;
  h: number;
  createdAt: number;
};

/** صور إيصال دفعة معيّنة (الأحدث أولًا) */
export const photosOfPayment = (all: PatientPhoto[], paymentId: string): PatientPhoto[] => all.filter((p) => p.paymentId === paymentId).sort(newestFirst);

/** صور مريض لنمط معيّن (الأحدث أولًا) */
export const photosOfType = (all: PatientPhoto[], patientId: string, type: PhotoType): PatientPhoto[] => photosOf(all, patientId).filter((p) => p.type === type);

export const isPhotoKind = (v: unknown): v is PhotoKind => v === "before" || v === "after" || v === "xray" || v === "other";

/** معرّفات آمنة لاسم الملف (تُستعمل في مسار الملف، فلا نقبل غير الحروف والأرقام والشرطة) */
export const isSafePhotoId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);

const newestFirst = (a: PatientPhoto, b: PatientPhoto) => (a.takenAt === b.takenAt ? b.createdAt - a.createdAt : a.takenAt < b.takenAt ? 1 : -1);

/** صور مريض: الأحدث أولًا */
export function photosOf(all: PatientPhoto[], patientId: string): PatientPhoto[] {
  return all.filter((p) => p.patientId === patientId).sort(newestFirst);
}

export function filterByKind(list: PatientPhoto[], kind: PhotoKind | "all"): PatientPhoto[] {
  return kind === "all" ? list : list.filter((p) => p.kind === kind);
}

/** تجميع حسب التاريخ (الأحدث أولًا) للعرض في المعرض */
export function groupByDate(list: PatientPhoto[]): { date: string; items: PatientPhoto[] }[] {
  const m = new Map<string, PatientPhoto[]>();
  for (const p of [...list].sort(newestFirst)) {
    const a = m.get(p.takenAt);
    if (a) a.push(p);
    else m.set(p.takenAt, [p]);
  }
  return Array.from(m, ([date, items]) => ({ date, items }));
}

/**
 * مقارنات قبل/بعد مقترحة تلقائيًا. لكل صورة «بعد» نبحث عن «قبل» غير مستعملة، الأقدم منها أو بتاريخها:
 * (1) نفس الجلسة، ثم (2) نفس الزيارة، ثم (3) نفس السن، ثم (4) نفس زاوية صور التقويم (الوجه الأمامي مع الوجه الأمامي...)، ثم (5) لا مطابقة (لا نخمّن بلا سبب). كل «قبل» تُستعمل مرة واحدة.
 */
export function pairBeforeAfter(list: PatientPhoto[]): { before: PatientPhoto; after: PatientPhoto }[] {
  const befores = list.filter((p) => p.kind === "before");
  const used = new Set<string>();
  const pairs: { before: PatientPhoto; after: PatientPhoto }[] = [];
  const afters = list.filter((p) => p.kind === "after").sort(newestFirst);
  for (const after of afters) {
    const ok = (b: PatientPhoto) => !used.has(b.id) && b.takenAt <= after.takenAt;
    const latest = (xs: PatientPhoto[]) => [...xs].sort(newestFirst)[0];
    const bySession = after.sessionId ? latest(befores.filter((b) => ok(b) && b.sessionId === after.sessionId)) : undefined;
    const byAppt = after.apptId ? latest(befores.filter((b) => ok(b) && b.apptId === after.apptId)) : undefined;
    const byTooth = after.tooth ? latest(befores.filter((b) => ok(b) && !!b.tooth && b.tooth === after.tooth)) : undefined;
    // صور التقويم الموجّهة: الزاوية نفسها (التسمية في الوصف) من النمط نفسه
    const byView = after.type === "ortho" && after.caption ? latest(befores.filter((b) => ok(b) && b.type === "ortho" && b.caption === after.caption)) : undefined;
    const before = bySession ?? byAppt ?? byTooth ?? byView;
    if (before) {
      used.add(before.id);
      pairs.push({ before, after });
    }
  }
  return pairs;
}

/** شريك مقترح للمقارنة مع صورة محددة: النوع المقابل بنفس السن أو الجلسة، وإلا الأقرب تاريخًا من النوع المقابل */
export function suggestPartner(list: PatientPhoto[], photo: PatientPhoto): PatientPhoto | undefined {
  const opposite: PhotoKind | null = photo.kind === "before" ? "after" : photo.kind === "after" ? "before" : null;
  const pool = list.filter((p) => p.id !== photo.id && (opposite ? p.kind === opposite : p.kind === photo.kind));
  if (!pool.length) return undefined;
  const score = (p: PatientPhoto) => (photo.sessionId && p.sessionId === photo.sessionId ? 4 : 0) + (photo.apptId && p.apptId === photo.apptId ? 2 : 0) + (photo.tooth && p.tooth === photo.tooth ? 1 : 0);
  const days = (p: PatientPhoto) => Math.abs(Date.parse(p.takenAt) - Date.parse(photo.takenAt)) || 0;
  return [...pool].sort((a, b) => score(b) - score(a) || days(a) - days(b))[0];
}

export function photoStats(all: PatientPhoto[], patientId?: string): { count: number; bytes: number } {
  const xs = patientId ? all.filter((p) => p.patientId === patientId) : all;
  return { count: xs.length, bytes: xs.reduce((n, p) => n + (p.bytes || 0), 0) };
}

export const LOCAL_SCOPE = "local";
export const photoScope = (p: Pick<PatientPhoto, "scope">): string => p.scope || LOCAL_SCOPE;

/**
 * صور مريضها لم يعد موجودًا في **نفس النطاق** (بعد حذف مريض): تُعرض لتنظيفها يدويًا، لا تُحذف تلقائيًا (حذف المريض قابل للتراجع).
 * صور عيادة أخرى (بعد تبديل العيادة) ليست يتيمة أبدًا: مرضاها غائبون محليًا فقط.
 */
export function orphanPhotos(all: PatientPhoto[], patientIds: Set<string>, scope: string): PatientPhoto[] {
  return all.filter((p) => photoScope(p) === scope && !patientIds.has(p.patientId));
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} بايت`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} ك.ب`;
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} م.ب`;
}

/** تنظيف حقول وصف يدخلها المستخدم قبل الحفظ */
export function cleanPhotoMeta(p: Pick<PatientPhoto, "tooth" | "caption">): Pick<PatientPhoto, "tooth" | "caption"> {
  const tooth = p.tooth?.trim().slice(0, 6) || undefined;
  const caption = p.caption?.trim().slice(0, 200) || undefined;
  return { tooth, caption };
}

export type PhotoCrop = "none" | "square" | "4:3";
export type PhotoRotation = 0 | 90 | 180 | 270;

/** أبعاد الصورة بعد التدوير (90/270 تبدّل الطول والعرض) */
export function rotatedDims(w: number, h: number, rot: PhotoRotation): { w: number; h: number } {
  return rot === 90 || rot === 270 ? { w: h, h: w } : { w, h };
}

/**
 * قصّ مركزي بنسبة ثابتة: يأخذ أكبر مستطيل بهذه النسبة داخل الصورة (النسبة عرض÷ارتفاع للصورة الأفقية؛
 * للصورة العمودية تُقلب النسبة 4:3 إلى 3:4 كي لا يُقتطع منها كثيرًا). none ← null.
 */
export function cropRect(w: number, h: number, crop: PhotoCrop): { originX: number; originY: number; width: number; height: number } | null {
  if (crop === "none" || w <= 0 || h <= 0) return null;
  const ratio = crop === "square" ? 1 : w >= h ? 4 / 3 : 3 / 4;
  let cw = w;
  let ch = Math.round(w / ratio);
  if (ch > h) {
    ch = h;
    cw = Math.round(h * ratio);
  }
  cw = Math.min(cw, w);
  return { originX: Math.floor((w - cw) / 2), originY: Math.floor((h - ch) / 2), width: cw, height: ch };
}

/** مستطيل قصّ حر كنِسَب من الصورة بعد التدوير (0..1)، فلا يتأثر بالدقة */
export type PhotoCropRect = { x: number; y: number; w: number; h: number };

/** يحوّل نِسَب القصّ إلى بكسلات صحيحة داخل حدود الصورة (لا يخرج عنها ولا يقل عن بكسل) */
export function rectFromFrac(f: PhotoCropRect, w: number, h: number): { originX: number; originY: number; width: number; height: number } {
  const c = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
  const originX = Math.min(w - 1, Math.floor(c(f.x) * w));
  const originY = Math.min(h - 1, Math.floor(c(f.y) * h));
  const width = Math.max(1, Math.min(w - originX, Math.round(c(f.w) * w)));
  const height = Math.max(1, Math.min(h - originY, Math.round(c(f.h) * h)));
  return { originX, originY, width, height };
}
