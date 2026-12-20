/**
 * حارس تصنيف المخازن المحفوظة (B8): npx --yes tsx scripts/test-store-coverage.ts
 * كل مخزن يستعمل persist في src/store يجب أن يُصنَّف هنا صراحةً، حتى لا يُضاف مخزن بيانات جديد ويُنسى في النسخ الاحتياطي.
 *  backed   : داخل النسخة الاحتياطية العادية (backup.ts)
 *  ownPath  : له مسار نسخ مستقل
 *  cloud    : مزامنة السحابة فقط (ليس في النسخة الاحتياطية العادية)
 *  notData  : إعدادات واجهة أو ذاكرة مؤقتة أو مسودات أو تشخيص، لا بيانات يخسرها المستخدم
 *  gap      : بيانات مستخدم غير مشمولة بأي نسخة (فجوة معروفة بانتظار قرار المالك؛ إضافتها تغيّر شكل النسخة وتحتاج ترحيلًا واختبارًا)
 */
import { readdirSync, readFileSync } from "node:fs";
import { MIGRATIONS } from "../src/lib/backupFormat";

type Kind = "backed" | "ownPath" | "cloud" | "notData" | "gap";
const CLASS: Record<string, [Kind, string]> = {
  useAlarms: ["backed", "data.alarms"],
  useClinic: ["backed", "data.clinic"],
  useExtras: ["backed", "data.extras"],
  usePlanner: ["backed", "data.planner"],
  useSettings: ["backed", "data.settings"],
  useSleep: ["backed", "data.sleep"],
  usePlaces: ["backed", "data.places (الأماكن والمسارات)"],
  useCountdowns: ["ownPath", "countdowns/backup"],
  usePatientPhotos: ["ownPath", "photoBackup.ts (نسخة صور مستقلة مشفّرة)"],
  usePrayerLog: ["cloud", "تُزامَن مع السحابة؛ ليست في النسخة العادية"],
  useApptDraft: ["notData", "مسودة موعد"],
  usePatientDraft: ["notData", "مسودة مريض"],
  useDesktopPrefs: ["notData", "تفضيلات ويندوز"],
  useDevice: ["notData", "معرّف الجهاز"],
  useHomeLayout: ["notData", "ترتيب الرئيسية"],
  useQuranPrefs: ["notData", "تفضيلات القرآن"],
  useRecents: ["notData", "الأخيرة"],
  useSmart: ["notData", "اقتراحات تجاهلها المستخدم اليوم"],
  useSyncConflicts: ["notData", "سجل تشخيص المزامنة"],
  useUiPrefs: ["notData", "تفضيلات الواجهة"],
  useWeather: ["notData", "ذاكرة مؤقتة للطقس"],
  useZim: ["notData", "فهرس ملفات على الجهاز (مجمَّد)"],
  useDocs: ["gap", "بطاقات تشير إلى ملفات على الجوال: نسخ البطاقات وحدها يعيد بطاقات بلا ملفات، فتحتاج نسخ الملفات نفسها"],
  useKnowledge: ["gap", "كتب/ملفات مع علامات وملاحظات تشير إليها؛ نفس مشكلة المستندات"],
};

let failed = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}${cond ? "" : ` ${extra}`}`);
};

const stores = readdirSync("src/store")
  .filter((f) => f.endsWith(".ts") && /\bpersist\(/.test(readFileSync(`src/store/${f}`, "utf8")))
  .map((f) => f.replace(/\.ts$/, ""))
  .sort();

for (const s of stores) {
  const c = CLASS[s];
  ok(`${s} مصنَّف${c ? ` — ${c[0]}: ${c[1]}` : ""}`, !!c, "← مخزن محفوظ جديد غير مصنَّف: أضفه للنسخة الاحتياطية أو صنّفه هنا عمدًا");
}
for (const s of Object.keys(CLASS)) ok(`${s} ما زال موجودًا`, stores.includes(s), "← تصنيف قديم لمخزن لم يعد موجودًا: احذفه من القائمة");

// المخازن المشمولة فعلًا في backup.ts (يقرأ المخزن ويكتبه)
const backupSrc = readFileSync("src/lib/backup.ts", "utf8");
for (const [s, [k]] of Object.entries(CLASS)) if (k === "backed") ok(`${s} مذكور في backup.ts`, backupSrc.includes(s), "← مصنَّف «backed» لكن backup.ts لا يقرؤه");

// صور المرضى لها مسارها
ok("photoBackup.ts موجود وفيه اسم مخزن الصور أو دوال الجزء/الدمج", readFileSync("src/lib/photoBackup.ts", "utf8").includes("PatientPhoto"));

// الفجوات المعروفة تُعلَن في كل تشغيل كي لا تُنسى
const gaps = Object.entries(CLASS).filter(([, [k]]) => k === "gap").map(([s]) => s);
console.log(`\nفجوات معروفة (بيانات بلا نسخة ولا سحابة): ${gaps.join("، ")}`);
console.log(`إصدارات ترحيل النسخة الاحتياطية المعرَّفة: ${Object.keys(MIGRATIONS).length}`);
console.log(failed ? `\n${failed} فحص فشل` : `\nكل المخازن (${stores.length}) مصنَّفة`);
if (failed) process.exit(1);
