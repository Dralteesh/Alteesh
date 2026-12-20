/**
 * حارس تغطية النسخ الاحتياطي: npx --yes tsx scripts/test-backup-coverage.ts
 * كل مجموعة تُزامَن مع السحابة (listSlice في cloudSync.ts) يجب أن تكون في النسخة الاحتياطية (backupFormat.ts)،
 * وإلا ضاعت عند الاستعادة. المستثنى معلَن هنا وأي إضافة جديدة تُفشل الاختبار حتى تُضاف للنسخة أو تُستثنى عمدًا.
 */
import { readFileSync } from "node:fs";
import { CLINIC_KEYS, EXTRAS_KEYS, PLANNER_KEYS, SLEEP_KEYS } from "../src/lib/backupFormat";

/** مخازن لها نسخها الخاص أو غير مشمولة عمدًا حتى الآن */
const EXEMPT: Record<string, string> = {
  "useCountdowns.items": "لها نسخة خاصة (countdowns/backup)",
  "useAlarms.alarms": "مشمولة كـ data.alarms",
};
const COVERED: Record<string, readonly string[]> = { usePlanner: PLANNER_KEYS, useClinic: CLINIC_KEYS, useExtras: EXTRAS_KEYS, useSleep: SLEEP_KEYS };

const src = readFileSync("src/lib/cloudSync.ts", "utf8");
const re = /listSlice\("([a-z_]+)",\s*(use[A-Za-z]+)(?: as any)?,\s*"([A-Za-z]+)"/g;
let failed = 0;
let n = 0;
for (const m of src.matchAll(re)) {
  n++;
  const [, table, store, key] = m;
  const id = `${store}.${key}`;
  const ok = !!COVERED[store]?.includes(key) || id in EXEMPT;
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${table} (${id})${ok ? (id in EXEMPT ? ` — مستثنى: ${EXEMPT[id]}` : "") : " غير موجود في النسخة الاحتياطية"}`);
}
if (n < 27) {
  failed++;
  console.log(`✗ وجدت ${n} شريحة فقط (المتوقع 27): تغيّر شكل listSlice؟ حدّث التعبير النمطي`);
}
// المستثنى يجب أن يبقى مستعملًا (لا استثناءات ميتة)
for (const id of Object.keys(EXEMPT)) {
  const [store, key] = id.split(".");
  if (!new RegExp(`${store}(?: as any)?,\\s*"${key}"`).test(src)) {
    failed++;
    console.log(`✗ استثناء قديم لم يعد في cloudSync: ${id}`);
  }
}
console.log(failed ? `\n✗ فشل ${failed}` : `\n✓ ${n} شريحة مغطّاة أو مستثناة عمدًا`);
process.exit(failed ? 1 : 0);
