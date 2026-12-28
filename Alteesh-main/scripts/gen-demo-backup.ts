/**
 * يولّد ملف نسخة احتياطية تجريبية كبيرة: npx --yes tsx scripts/gen-demo-backup.ts [عدد المرضى=600] [الملف=DentistPlanner-demo-600.json]
 * يُستعاد من «استعادة من ملف» على هاتف تجريبي بلا حساب مزامنة (انظر demo-data.ts).
 */
import { writeFileSync } from "node:fs";
import { makeDemoBackup } from "./demo-data";

const n = Math.max(1, Number(process.argv[2]) || 600);
const out = process.argv[3] || `DentistPlanner-demo-${n}.json`;
writeFileSync(out, JSON.stringify(makeDemoBackup(n)));
console.log(`كُتب ${out} (${n} مريض)`);
