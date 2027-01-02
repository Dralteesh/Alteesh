/**
 * مزامنة صور المرضى والأشعة بين أجهزة الحساب نفسه. كل صورة تُشفَّر على الجهاز قبل رفعها.
 * مفتاح الصور عشوائي، ويُحفظ في السحابة مقفلًا بكلمة مرور الصور: الخادم لا يستطيع فتحه.
 */
import * as Crypto from "expo-crypto";
import * as FileSystem from "expo-file-system/legacy";
import { getOwner } from "@/lib/sync/cloudSync";
import { decryptBackupText, encryptBackupText } from "@/lib/security/cryptoText";
import { kvGet, kvSet } from "@/lib/data/kvdb";
import { deletePhoto } from "@/lib/patients/patientPhotos";
import { PHOTO_BACKUP_APP, PHOTO_BACKUP_VERSION, parsePart } from "@/lib/backups/photoBackup";
import { PHOTO_SYNC_KV, planPhotoSync } from "@/lib/sync/photoSyncPlan";
import { openWithDeviceKey, sealWithDeviceKey } from "@/lib/data/secureStore";
import { supabase } from "@/lib/sync/supabase";
import { open, sealFast } from "@/lib/security/vault";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";

const BUCKET = "patient-photos";
const DIR = `${FileSystem.documentDirectory}patient-photos/`;
type State = { userId: string; key: string; synced: string[] };

const hex = (n: number) => Array.from(Crypto.getRandomBytes(n), (b) => b.toString(16).padStart(2, "0")).join("");

async function load(userId: string): Promise<State | null> {
  try {
    const raw = await kvGet(PHOTO_SYNC_KV);
    const s = raw ? (JSON.parse(await openWithDeviceKey(raw)) as State) : null;
    return s?.userId === userId ? s : null;
  } catch {
    return null;
  }
}
const save = async (s: State) => kvSet(PHOTO_SYNC_KV, await sealWithDeviceKey(JSON.stringify(s)));

export const photoSyncReady = async (userId: string) => !!(await load(userId));

const bucket = () => supabase.storage.from(BUCKET);

async function put(path: string, text: string) {
  const { error } = await bucket().upload(path, text, { upsert: true, contentType: "text/plain" });
  if (error) throw new Error(error.message);
}

/** null = غير موجود. أي خطأ آخر يُرمى، كي لا يُنشأ مفتاح جديد فوق القديم عند انقطاع الشبكة */
async function get(userId: string, name: string): Promise<string | null> {
  const { data: list, error: listError } = await bucket().list(userId, { search: name });
  if (listError) throw new Error(listError.message);
  if (!list?.some((f) => f.name === name)) return null;
  const { data, error } = await bucket().download(`${userId}/${name}`);
  if (error || !data) throw new Error(error?.message ?? "تعذّر التنزيل");
  // FileReader يعمل في أندرويد والمتصفح (Blob.text غير متاح في أندرويد)
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(new Error("تعذّرت قراءة الملف"));
    r.readAsText(data);
  });
}

/** أول مرة: ينشئ المفتاح. وبعدها يفتحه بكلمة المرور نفسها على أي جهاز */
export async function setupPhotoSync(userId: string, password: string): Promise<void> {
  if (password.length < 8) throw new Error("كلمة مرور الصور 8 أحرف على الأقل.");
  const stored = await get(userId, "key.json");
  let key: string;
  if (stored) {
    const dec = decryptBackupText(stored, password);
    if (!dec.ok) throw new Error("كلمة مرور الصور غير صحيحة.");
    key = dec.plain;
  } else {
    key = hex(32);
    // دون upsert: إن سبقنا جهاز آخر فلا نكتب فوق مفتاحه
    const { error } = await bucket().upload(`${userId}/key.json`, encryptBackupText(key, password), { contentType: "text/plain" });
    if (error) throw new Error(error.message);
  }
  await save({ userId, key, synced: [] });
}

async function listAll(userId: string): Promise<string[]> {
  const names: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket().list(userId, { limit: 1000, offset });
    if (error) throw new Error(error.message);
    names.push(...(data ?? []).map((f) => f.name));
    if (!data || data.length < 1000) return names;
  }
}

export type PhotoSyncResult = { up: number; down: number; removed: number; failed: number };
let running: Promise<PhotoSyncResult | null> | null = null;

export function syncPhotos(userId: string): Promise<PhotoSyncResult | null> {
  running ??= run(userId).finally(() => {
    running = null;
  });
  return running;
}

async function run(userId: string): Promise<PhotoSyncResult | null> {
  const state = await load(userId);
  if (!state || !usePatientPhotos.persist.hasHydrated() || (await getOwner()) !== userId) return null;
  const photos = usePatientPhotos.getState().photos;
  const plan = planPhotoSync(photos.map((p) => p.id), await listAll(userId), state.synced);
  const synced = new Set(state.synced);
  const result: PhotoSyncResult = { up: 0, down: 0, removed: 0, failed: 0 };
  const each = async (ids: string[], work: (id: string) => Promise<void>) => {
    for (const id of ids) {
      try {
        await work(id);
        await save({ ...state, synced: [...synced] });
      } catch (e) {
        result.failed++;
        console.log("[planner] photo sync", String(e));
      }
    }
  };

  await each(plan.delRemote, async (id) => {
    await put(`${userId}/${id}.del`, "1");
    await bucket().remove([`${userId}/${id}.bin`]);
    synced.delete(id);
    result.removed++;
  });
  await each(plan.delLocal, async (id) => {
    await deletePhoto(id);
    synced.delete(id);
    result.removed++;
  });
  await each(plan.upload, async (id) => {
    const meta = photos.find((p) => p.id === id)!;
    const full = await openWithDeviceKey(await FileSystem.readAsStringAsync(`${DIR}${id}.p`));
    const thumb = await openWithDeviceKey(await FileSystem.readAsStringAsync(`${DIR}${id}.t`));
    const part = { app: PHOTO_BACKUP_APP, version: PHOTO_BACKUP_VERSION, exportId: id, part: 1, of: 1, createdAt: "", photos: [{ meta, full, thumb }] };
    await put(`${userId}/${id}.bin`, sealFast(JSON.stringify(part), state.key, hex(24)));
    synced.add(id);
    result.up++;
  });
  await each(plan.download, async (id) => {
    const sealed = await get(userId, `${id}.bin`);
    if (!sealed) return;
    const parsed = parsePart(open(sealed, state.key));
    const entry = parsed.ok ? parsed.part.photos[0] : undefined;
    if (!entry || entry.meta.id !== id) throw new Error("ملف صورة غير صالح");
    await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => undefined);
    await FileSystem.writeAsStringAsync(`${DIR}${id}.p`, await sealWithDeviceKey(entry.full));
    await FileSystem.writeAsStringAsync(`${DIR}${id}.t`, await sealWithDeviceKey(entry.thumb));
    usePatientPhotos.getState().add(entry.meta);
    synced.add(id);
    result.down++;
  });
  // ما هو موجود في الجهتين يُسجَّل متزامنًا
  const remoteNow = new Set(await listAll(userId));
  for (const p of usePatientPhotos.getState().photos) if (remoteNow.has(`${p.id}.bin`)) synced.add(p.id);
  await save({ ...state, synced: [...synced] });
  return result;
}
