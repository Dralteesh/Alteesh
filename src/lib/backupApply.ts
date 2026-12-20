/**
 * تطبيق نسخة احتياطية على الهاتف (منطق نقي بلا React ولا مخازن، قابل للاختبار — B5).
 * الترتيب مهم: نسخة الأمان تُؤخذ قبل أي استبدال، وفشلها لا يمنع الاستعادة،
 * والنسخ القديمة بلا نوم/أماكن لا تمسح ما في الهاتف.
 */
import { CLINIC_KEYS, EXTRAS_KEYS, PLANNER_KEYS, type Backup } from "./backupFormat";

export type ApplyIO = {
  /** يحفظ الحالة الحالية (مشفّرة) قبل الاستبدال */
  saveSafety: () => void;
  setPlanner: (patch: Record<string, unknown>) => void;
  setClinic: (patch: Record<string, unknown>) => void;
  setExtras: (patch: Record<string, unknown>) => void;
  setSleep: (logs: unknown) => void;
  setPlaces: (places: unknown, tracks: unknown) => void;
  setAlarms: (alarms: unknown) => void;
  setSettings: (patch: Record<string, unknown>) => void;
  /** مفاتيح الإعدادات المعروفة (DEFAULT_SETTINGS) */
  settingKeys: string[];
};

export function applyBackupWith(b: Backup, io: ApplyIO): void {
  try {
    io.saveSafety();
  } catch {
    // لا نمنع الاستعادة بسبب فشل نسخة الأمان
  }
  const planner: Record<string, unknown> = {};
  for (const k of PLANNER_KEYS) planner[k] = b.data.planner[k];
  io.setPlanner(planner);

  const clinic: Record<string, unknown> = {};
  for (const k of CLINIC_KEYS) clinic[k] = b.data.clinic[k];
  io.setClinic(clinic);

  const extras: Record<string, unknown> = {};
  for (const k of EXTRAS_KEYS) extras[k] = b.data.extras[k];
  io.setExtras(extras);

  // النسخ القديمة بلا سجلات نوم: لا نمسح ما في الهاتف
  if (b.data.sleep) io.setSleep(b.data.sleep);

  // النسخ القديمة بلا أماكن: لا نمسح ما في الهاتف
  if (b.data.places) io.setPlaces(b.data.places.places, b.data.places.tracks);

  io.setAlarms(b.data.alarms);

  const patch: Record<string, unknown> = {};
  for (const k of io.settingKeys) if (k in b.data.settings) patch[k] = b.data.settings[k];
  io.setSettings(patch);
}
