// D13: شريط إجراءات ملف المريض: npx --yes tsx scripts/tests/patients/test-d13-actions.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { patientActions } from "../../../src/lib/patients/patientActions";

let failed = 0;
const ok = (n: string, c: boolean) => { if (!c) failed++; console.log(`${c ? "✓" : "✗"} ${n}`); };
const ids = (can: (p: string, w?: boolean) => boolean) => patientActions(can).map((a) => a.id).join();

ok("المالك: الإجراءات الخمسة بالترتيب", ids(() => true) === "appointment,rx,payment,photo,docs");
ok("القراءة فقط (مساعد): لا إجراءات كتابة، يبقى المستند", ids((p, w) => !w && p === "clinic_patients") === "docs");
ok("سكرتيرة بلا وصفات ولا فحوص: موعد ودفعة ومستند", ids((p) => ["clinic_appointments", "clinic_payments", "clinic_patients"].includes(p)) === "appointment,payment,docs");
ok("بلا أي صلاحية: لا شيء", ids(() => false) === "");
const a = patientActions(() => true);
ok("الوصفة والمستند والموعد مسارات موجودة", a.filter((x) => x.kind === "route").every((x) => { try { readFileSync(join(__dirname, "../../..", "src/app", `${x.route!.slice(1)}.tsx`)); return true; } catch { return false; } }));
const pv = readFileSync(join(__dirname, "../../../src/components/clinic/patient/PatientView.tsx"), "utf8");
ok("الشريط في رأس ملف المريض ويمرّر patientId", pv.includes("patientActions(can)") && pv.includes("params: { patientId: patient.id }"));
ok("«صورة» تفتح تبويب الصور (ضغطة واحدة)", pv.includes('setSection("photos")'));
process.exit(failed ? 1 : 0);
