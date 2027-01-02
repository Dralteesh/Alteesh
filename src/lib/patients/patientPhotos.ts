import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import { AppState } from "react-native";
import { useOrg } from "@/lib/account/clinicOrg";
import { uid } from "@/lib/common/id";
import { LOCAL_SCOPE, PHOTO_THUMB_SIDE, cleanPhotoMeta, cropRect, photoQuality, rectFromFrac, rotatedDims, type PhotoCrop, type PhotoCropRect, type PhotoRotation, isSafePhotoId, isPhotoType, type PatientPhoto, type PhotoKind, type PhotoType } from "@/lib/patients/photoModel";
import { PHOTO_BACKUP_APP, PHOTO_BACKUP_VERSION, checkComplete, mergePlan, openPart, partFileName, planParts, sealPart, type PhotoPart, type PhotoPartEntry } from "@/lib/backups/photoBackup";
import { kvRemove } from "@/lib/data/kvdb";
import { PHOTO_SYNC_KV } from "@/lib/sync/photoSyncPlan";
import { openWithDeviceKey, sealWithDeviceKey } from "@/lib/data/secureStore";
import { useDevice } from "@/store/settings/useDevice";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";
import { visitStampWithAppt } from "@/lib/visit/visitStamp";

/**
 * صور المرضى على الهاتف. كل صورة ملفان في مجلد التطبيق الخاص، **مشفّران بمفتاح الجهاز** (Keystore، AES-256 + HMAC):
 *   <id>.p = الصورة (JPEG مصغّرة حتى 1600px)  و  <id>.t = مصغّرة المعرض (256px).
 * لا يُكتب JPEG خام على القرص: العرض عبر data URI من الذاكرة، وتُفرَّغ الذاكرة عند الذهاب للخلفية.
 * الوصف في usePatientPhotos (مشفّر أيضًا). لا مزامنة سحابية ولا نسخة احتياطية عادية: النسخة المستقلة في آخر هذا الملف.
 */
const DIR = `${FileSystem.documentDirectory}patient-photos/`;
const fullPath = (id: string) => `${DIR}${id}.p`;
const thumbPath = (id: string) => `${DIR}${id}.t`;

async function ensureDir() {
  const info = await FileSystem.getInfoAsync(DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(DIR, { intermediates: true });
}

/** نطاق البيانات الحالي: العيادة النشطة أو «local» */
export const currentPhotoScope = (): string => useOrg.getState().active()?.id ?? LOCAL_SCOPE;

const dataUri = (b64: string) => `data:image/jpeg;base64,${b64}`;
const b64Bytes = (b64: string) => Math.floor((b64.length * 3) / 4);
const tick = () => new Promise<void>((r) => setTimeout(r, 16));

// ── ذاكرة مؤقتة صغيرة (تُمسح عند الخلفية) ──
const thumbCache = new Map<string, string>();
const fullCache = new Map<string, string>();
const THUMB_CAP = 90;
const FULL_CAP = 3;
function remember(m: Map<string, string>, cap: number, k: string, v: string) {
  m.delete(k);
  m.set(k, v);
  while (m.size > cap) m.delete(m.keys().next().value as string);
}
export function clearPhotoCaches() {
  thumbCache.clear();
  fullCache.clear();
}
let hooked = false;
function hookAppState() {
  if (hooked) return;
  hooked = true;
  AppState.addEventListener("change", (s) => {
    if (s !== "active") clearPhotoCaches();
  });
}

/** يقرأ صورة (full/thumb) كـ data URI؛ null إن كان الملف مفقودًا أو تالفًا أو تعذّر المفتاح */
export async function readPhotoUri(id: string, which: "full" | "thumb"): Promise<string | null> {
  if (!isSafePhotoId(id)) return null;
  hookAppState();
  const cache = which === "full" ? fullCache : thumbCache;
  const hit = cache.get(id);
  if (hit) return hit;
  try {
    const sealed = await FileSystem.readAsStringAsync(which === "full" ? fullPath(id) : thumbPath(id));
    const uri = dataUri(await openWithDeviceKey(sealed));
    remember(cache, which === "full" ? FULL_CAP : THUMB_CAP, id, uri);
    return uri;
  } catch {
    return null;
  }
}

// ── الالتقاط والحفظ ──
export type PickResult = { uri: string; width: number; height: number; temp: boolean } | { error: string } | null;

/** يفتح الكاميرا أو المعرض. temp=true: ملف مؤقت في كاش التطبيق يُحذف بعد الحفظ */
export async function pickPhoto(source: "camera" | "library"): Promise<PickResult> {
  try {
    if (source === "camera") {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return { error: "لم تُمنح صلاحية الكاميرا." };
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 });
      if (r.canceled || !r.assets?.[0]) return null;
      const a = r.assets[0];
      return { uri: a.uri, width: a.width, height: a.height, temp: true };
    }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
    if (r.canceled || !r.assets?.[0]) return null;
    const a = r.assets[0];
    return { uri: a.uri, width: a.width, height: a.height, temp: false };
  } catch (e) {
    return { error: (e as Error)?.message || "تعذّر فتح الكاميرا أو المعرض." };
  }
}

async function shrink(uri: string, w: number, h: number, side: number, quality: number) {
  const long = Math.max(w, h);
  const actions: ImageManipulator.Action[] = long > side ? [{ resize: w >= h ? { width: side } : { height: side } }] : [];
  return ImageManipulator.manipulateAsync(uri, actions, { compress: quality, format: ImageManipulator.SaveFormat.JPEG, base64: true });
}

/** تدوير/قصّ مركزي قبل الحفظ: يُنتج ملفًا مؤقتًا جديدًا من الأصل (بلا فقد تراكمي). الأصل لا يُمسّ؛ على المستدعي حذف الناتج */
export async function editPending(src: { uri: string; width: number; height: number }, rot: PhotoRotation, crop: PhotoCrop | PhotoCropRect): Promise<{ uri: string; width: number; height: number; temp: boolean }> {
  const actions: ImageManipulator.Action[] = [];
  if (rot) actions.push({ rotate: rot });
  const d = rotatedDims(src.width, src.height, rot);
  const rect = typeof crop === "string" ? cropRect(d.w, d.h, crop) : rectFromFrac(crop, d.w, d.h);
  if (rect) actions.push({ crop: rect });
  if (!actions.length) return { ...src, temp: false };
  const r = await ImageManipulator.manipulateAsync(src.uri, actions, { compress: 1, format: ImageManipulator.SaveFormat.JPEG });
  return { uri: r.uri, width: r.width, height: r.height, temp: true };
}

export type NewPhoto = { patientId: string; kind: PhotoKind; takenAt: string; sessionId?: string; apptId?: string; paymentId?: string; type?: PhotoType; tooth?: string; caption?: string };

/** يصغّر الصورة ويشفّرها ويحفظها ويسجّل وصفها. يرمي رسالة عربية واضحة عند الفشل (ولا يُبقي ملفات ناقصة) */
export async function savePhoto(src: { uri: string; width: number; height: number; temp: boolean }, rawMeta: NewPhoto): Promise<PatientPhoto> {
  // ب2: صورة بلا ربط تُختم بالزيارة الجارية للمريض إن وُجدت
  const meta: NewPhoto = rawMeta.sessionId || rawMeta.apptId ? rawMeta : { ...rawMeta, ...visitStampWithAppt(rawMeta.patientId) };
  const id = uid();
  let full: ImageManipulator.ImageResult | undefined;
  let thumb: ImageManipulator.ImageResult | undefined;
  try {
    const q = photoQuality(meta.kind);
    full = await shrink(src.uri, src.width, src.height, q.side, q.quality);
    if (!full.base64) throw new Error("no base64");
    thumb = await shrink(full.uri, full.width, full.height, PHOTO_THUMB_SIDE, 0.6);
    if (!thumb.base64) throw new Error("no base64");
    let sealedFull: string;
    let sealedThumb: string;
    try {
      sealedFull = await sealWithDeviceKey(full.base64);
      sealedThumb = await sealWithDeviceKey(thumb.base64);
    } catch {
      throw new Error("تعذّر الوصول لمفتاح التشفير في هذا الهاتف، فلم تُحفظ الصورة (لا نحفظ صورًا غير مشفّرة).");
    }
    await ensureDir();
    await FileSystem.writeAsStringAsync(fullPath(id), sealedFull);
    await FileSystem.writeAsStringAsync(thumbPath(id), sealedThumb);
    const photo: PatientPhoto = {
      id,
      patientId: meta.patientId,
      kind: meta.kind,
      takenAt: meta.takenAt,
      sessionId: meta.sessionId,
      apptId: meta.apptId,
      paymentId: meta.paymentId,
      type: isPhotoType(meta.type) ? meta.type : undefined,
      ...cleanPhotoMeta(meta),
      scope: currentPhotoScope(),
      bytes: b64Bytes(full.base64),
      w: full.width,
      h: full.height,
      createdAt: Date.now(),
    };
    usePatientPhotos.getState().add(photo);
    return photo;
  } catch (e) {
    await removeFiles(id);
    const msg = (e as Error)?.message ?? "";
    throw new Error(/[\u0600-\u06FF]/.test(msg) ? msg : "تعذّر حفظ الصورة. تأكد من توفر مساحة على الهاتف.");
  } finally {
    // لا نترك نسخًا غير مشفّرة في الكاش: مخرجات المعالج، ولقطة الكاميرا المؤقتة
    for (const u of [full?.uri, thumb?.uri, src.temp ? src.uri : undefined]) if (u) await FileSystem.deleteAsync(u, { idempotent: true }).catch(() => undefined);
  }
}

/**
 * يشارك صورة واحدة (واتساب، بريد...). تُفكّ وتُكتب مؤقتًا في كاش التطبيق ثم تُحذف بعد المشاركة؛
 * الواجهة تطلب تأكيدًا قبل الاستدعاء لأن الملف المشارَك غير مشفّر. يعيد رسالة خطأ أو null عند النجاح.
 */
export async function sharePhoto(id: string): Promise<string | null> {
  if (!isSafePhotoId(id)) return "صورة غير صالحة.";
  let uri: string | undefined;
  try {
    if (!(await Sharing.isAvailableAsync())) return "المشاركة غير متاحة على هذا الجهاز.";
    const b64 = await openWithDeviceKey(await FileSystem.readAsStringAsync(fullPath(id)));
    uri = `${FileSystem.cacheDirectory}share-${id}.jpg`;
    await FileSystem.writeAsStringAsync(uri, b64, { encoding: FileSystem.EncodingType.Base64 });
    await Sharing.shareAsync(uri, { mimeType: "image/jpeg", dialogTitle: "مشاركة الصورة" });
    return null;
  } catch {
    return "تعذّرت مشاركة الصورة (الملف مفقود أو تالف).";
  } finally {
    if (uri) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
  }
}

async function removeFiles(id: string) {
  if (!isSafePhotoId(id)) return;
  thumbCache.delete(id);
  fullCache.delete(id);
  await FileSystem.deleteAsync(fullPath(id), { idempotent: true }).catch(() => undefined);
  await FileSystem.deleteAsync(thumbPath(id), { idempotent: true }).catch(() => undefined);
}

export async function deletePhoto(id: string) {
  usePatientPhotos.getState().remove(id);
  await removeFiles(id);
}

export async function deletePhotos(ids: string[]) {
  usePatientPhotos.getState().removeMany(ids);
  for (const id of ids) await removeFiles(id);
}

/** يمسح كل الصور من الجهاز (تبديل الحساب أو حذف يدوي) */
export async function deleteAllPhotoFiles() {
  clearPhotoCaches();
  // سجل مزامنة الصور ومفتاحها يُمسحان معها، كي لا يُفهم المسح حذفًا يصل السحابة
  await kvRemove(PHOTO_SYNC_KV);
  // ملفًا ملفًا: تخزين المتصفح لا يعرف المجلدات، فحذف المجلد وحده يُبقي الملفات
  for (const { id } of usePatientPhotos.getState().photos) {
    for (const uri of [fullPath(id), thumbPath(id)]) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
  }
  usePatientPhotos.getState().resetAll();
  await FileSystem.deleteAsync(DIR, { idempotent: true }).catch(() => undefined);
}

// ── النسخة الاحتياطية المستقلة ──
export type ExportResult = { ok: true; parts: number; photos: number } | { ok: false; error: string };

/**
 * يصدّر كل الصور إلى مجلد يختاره المستخدم، أجزاء مشفّرة بكلمة مرور (dp-photos-…-partNofM.dpphotos).
 * كلمة المرور مستقلة عن مفتاح الجهاز، فتُستعاد على أي هاتف. تتقدّم الأجزاء واحدًا واحدًا فلا تمتلئ الذاكرة.
 */
export async function exportPhotoBackup(password: string, onProgress?: (done: number, total: number) => void): Promise<ExportResult> {
  const list = [...usePatientPhotos.getState().photos].sort((a, b) => a.createdAt - b.createdAt);
  if (!list.length) return { ok: false, error: "لا توجد صور لحفظها." };
  if (password.length < 8) return { ok: false, error: "كلمة المرور قصيرة (8 أحرف على الأقل)." };
  const SAF = FileSystem.StorageAccessFramework;
  if (!SAF) return { ok: false, error: "اختيار المجلد غير متاح على هذا الجهاز." };
  const perm = await SAF.requestDirectoryPermissionsAsync();
  if (!perm.granted) return { ok: false, error: "لم يُختر مجلد." };

  const plan = planParts(list.map((p) => ({ id: p.id, bytes: p.bytes })));
  const byId = new Map(list.map((p) => [p.id, p]));
  const exportId = uid();
  const date = new Date().toISOString().slice(0, 10);
  let done = 0;
  onProgress?.(0, list.length);
  for (let i = 0; i < plan.length; i++) {
    const photos: PhotoPartEntry[] = [];
    for (const id of plan[i]) {
      const meta = byId.get(id)!;
      try {
        const full = await FileSystem.readAsStringAsync(fullPath(id));
        const thumb = await FileSystem.readAsStringAsync(thumbPath(id));
        photos.push({ meta, full: await openWithDeviceKey(full), thumb: await openWithDeviceKey(thumb) });
      } catch {
        return { ok: false, error: "تعذّرت قراءة إحدى الصور (ملف مفقود أو تالف). لم تُكتب نسخة كاملة." };
      }
      done++;
      onProgress?.(done, list.length);
      await tick();
    }
    const part: PhotoPart = { app: PHOTO_BACKUP_APP, version: PHOTO_BACKUP_VERSION, exportId, part: i + 1, of: plan.length, createdAt: date, photos };
    try {
      const text = sealPart(part, password);
      const uri = await SAF.createFileAsync(perm.directoryUri, partFileName(date, i + 1, plan.length), "application/octet-stream");
      await FileSystem.writeAsStringAsync(uri, text);
    } catch {
      return { ok: false, error: "تعذّرت الكتابة في المجلد المختار. جرّب مجلدًا آخر." };
    }
    await tick();
  }
  useDevice.getState().set({ lastPhotoBackupAt: Date.now() });
  return { ok: true, parts: plan.length, photos: list.length };
}

export type ImportResult =
  | { ok: true; added: number; skipped: number; invalid: number; missingParts: number[]; mixed: boolean }
  | { ok: false; error: string };

/** يستعيد من ملف أو أكثر (أجزاء النسخة). يدمج ولا يستبدل: الصورة الموجودة بمعرّفها تُتخطّى */
export async function importPhotoBackup(password: string, onProgress?: (done: number, total: number) => void): Promise<ImportResult | null> {
  const pick = await DocumentPicker.getDocumentAsync({ type: "*/*", multiple: true, copyToCacheDirectory: true });
  if (pick.canceled || !pick.assets?.length) return null;
  const parts: PhotoPart[] = [];
  for (const a of pick.assets) {
    let text: string;
    try {
      text = await FileSystem.readAsStringAsync(a.uri);
    } catch {
      return { ok: false, error: `تعذّرت قراءة الملف ${a.name}.` };
    }
    await FileSystem.deleteAsync(a.uri, { idempotent: true }).catch(() => undefined);
    const r = openPart(text, password);
    if (!r.ok) return { ok: false, error: `${a.name}: ${r.error}` };
    parts.push(r.part);
    await tick();
  }
  const chk = checkComplete(parts);
  if (chk.mixed) return { ok: false, error: "الملفات المختارة من عمليتي نسخ مختلفتين. اختر أجزاء نسخة واحدة." };
  const have = new Set(usePatientPhotos.getState().photos.map((p) => p.id));
  const { add, skipped } = mergePlan(have, parts);
  const invalid = parts.reduce((n, p) => n + (p.dropped ?? 0), 0);
  await ensureDir();
  const added: PatientPhoto[] = [];
  let i = 0;
  onProgress?.(0, add.length);
  for (const e of add) {
    try {
      await FileSystem.writeAsStringAsync(fullPath(e.meta.id), await sealWithDeviceKey(e.full));
      await FileSystem.writeAsStringAsync(thumbPath(e.meta.id), await sealWithDeviceKey(e.thumb));
      added.push(e.meta);
    } catch {
      await removeFiles(e.meta.id);
      return { ok: false, error: "تعذّر حفظ الصور على هذا الهاتف (المساحة أو مفتاح التشفير). ما استُعيد قبل هذا بقي محفوظًا." };
    } finally {
      usePatientPhotos.getState().addMany(added.splice(0));
    }
    onProgress?.(++i, add.length);
    await tick();
  }
  return { ok: true, added: add.length, skipped, invalid, missingParts: chk.missing, mixed: false };
}
