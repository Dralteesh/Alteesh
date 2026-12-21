/**
 * حارس تغطية النسخ الاحتياطي: npx --yes tsx scripts/test-backup-coverage.ts
 * كل مجموعة تُزامَن مع السحابة (listSlice في cloudSync.ts) يجب أن تكون في النسخة الاحتياطية (backupFormat.ts)،
 * وإلا ضاعت عند الاستعادة. المستثنى معلَن هنا وأي إضافة جديدة تُفشل الاختبار حتى تُضاف للنسخة أو تُستثنى عمدًا.
 */
import { readFileSync } from "node:fs";
import { CLINIC_KEYS, EXTRAS_KEYS, PLANNER_KEYS, SLEEP_KEYS, makeBackup, parseBackup, restorePatches } from "../src/lib/backupFormat";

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
// B4: كل مفتاح في القوائم يبقى بعد نسخ ← قراءة ← استعادة (مفتاح يُضاف للقائمة ثم يسقط في makeBackup/restorePatches يُكشف هنا)
{
  const fill = (keys: readonly string[]) => Object.fromEntries(keys.map((k) => [k, [{ id: `${k}-1` }, { id: `${k}-2` }]]));
  const b = makeBackup(fill(PLANNER_KEYS), fill(CLINIC_KEYS), [{ id: "al" }], {}, fill(EXTRAS_KEYS), new Date(0));
  const p = parseBackup(JSON.stringify(b));
  if (!p.ok) {
    failed++;
    console.log("✗ النسخة المعبّأة لا تُقرأ: " + p.error);
  } else {
    const r = restorePatches(p.backup, []);
    for (const [name, keys, got] of [["planner", PLANNER_KEYS, r.planner], ["clinic", CLINIC_KEYS, r.clinic], ["extras", EXTRAS_KEYS, r.extras]] as const) {
      for (const k of keys) {
        const ok = (got as Record<string, unknown[]>)[k]?.length === 2;
        if (!ok) failed++;
        console.log(`${ok ? "✓" : "✗"} استعادة ${name}.${k}${ok ? "" : " فقدت عناصر"}`);
      }
    }
  }
}
console.log(failed ? `\n✗ فشل ${failed}` : `\n✓ ${n} شريحة مغطّاة أو مستثناة عمدًا`);
process.exit(failed ? 1 : 0);
