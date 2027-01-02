/**
 * B15: قياس مع 5000 مريض (أرقام حاسوب، للمقارنة قبل/بعد لا لزمن الهاتف). npx --yes tsx scripts/bench-large.ts
 */
import { performance } from "perf_hooks";
import { parseBackup } from "../src/lib/backups/backupFormat";
import { patientBalance } from "../src/lib/money/balances";
import { lastVisitFrom, lastVisitIndex, recallCandidates } from "../src/lib/patients/followups";
import { patientMatches } from "../src/lib/patients/patientSearch";
import { shardPieces } from "../src/lib/data/shardJson";
import { makeDemoBackup } from "./demo-data";

const backup = makeDemoBackup(5000, 7);
const c: any = backup.data.clinic;
const time = (name: string, fn: () => unknown) => {
  const t = performance.now();
  fn();
  console.log(`${name}: ${Math.round(performance.now() - t)} ms`);
};
const stored = { state: c, version: 0 };
const text = JSON.stringify(stored);
console.log(`مرضى ${c.patients.length} • مواعيد ${c.appointments.length} • جلسات ${c.sessions.length} • دفعات ${c.payments.length} • ${Math.round(text.length / 1024)} KB`);
time("الإقلاع: قراءة JSON", () => JSON.parse(text));
time("الحفظ: تقسيم وتسلسل", () => shardPieces(stored));
time("أرصدة كل المرضى", () => c.patients.forEach((p: any) => patientBalance(p.id, c.sessions, c.payments)));
time("آخر زيارة لكل المرضى", () => { const i = lastVisitIndex(c.sessions, c.appointments, "2026-12-21"); c.patients.forEach((p: any) => lastVisitFrom(p, i)); });
time("المتابعات", () => recallCandidates(c.patients, c.sessions, c.appointments, 6, new Date(2026, 11, 21)));
time("بحث في المرضى", () => c.patients.filter((p: any) => patientMatches(p, "محمد")));
const file = JSON.stringify(backup);
time("فحص نسخة احتياطية", () => parseBackup(file));
