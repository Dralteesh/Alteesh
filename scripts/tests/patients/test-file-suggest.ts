/** «أقسام المريض» بحسب إجراءاته. تشغيل: npx --yes tsx scripts/tests/patients/test-file-suggest.ts */
import { readFileSync } from "node:fs";
import { visibleFiles, suggestFiles } from "../../../src/lib/patients/fileSuggest";
let fail = 0;
const eq = (n: string, g: unknown, w: unknown) => { const ok = JSON.stringify(g) === JSON.stringify(w); if (!ok) fail++; console.log(`${ok ? "✓" : "✗"} ${n}${ok ? "" : `\n  got ${JSON.stringify(g)}\n  want ${JSON.stringify(w)}`}`); };
const none = { ortho: false, lab: false, perio: false };
eq("مريض حشوات عادي ← لا اقتراح", suggestFiles([], ["حشو ضوئي", "قلع"]), none);
eq("نوع تقويم ← ملف تقويم", suggestFiles(["ortho"], []), { ortho: true, lab: false, perio: false });
eq("تيجان أو زرع ← مخبر", [suggestFiles(["crowns"], []).lab, suggestFiles(["implant"], []).lab, suggestFiles(["endo", "pedo"], []).lab], [true, true, false]);
eq("إجراء لثة ← قياسات لثة", [suggestFiles([], ["تقليح وتجريف"]).perio, suggestFiles([], ["تنظيف جير"]).perio], [true, true]);
eq("تنظيف الأقنية والتسوس ليسا لثة", suggestFiles(["endo"], ["تنظيف وتشكيل الأقنية (عصب)", "تنظيف تسوس وحشو"]).perio, false);
eq("يظهر ما له بيانات أو ما يُقترح فقط", visibleFiles({ ortho: false, perio: true, lab: false }, { ortho: false, perio: false, lab: true }), { ortho: false, perio: true, lab: true });
const v = readFileSync("src/components/clinic/patient/PatientView.tsx", "utf8");
eq("الأقسام تأخذ الملفات المصفّاة، والإضافة مشروطة", [/files=\{files\}/.test(v), /rwPat && canAddFile/.test(v)], [true, true]);
eq("ضمن test الشامل", /test-file-suggest\.ts/.test(readFileSync("package.json", "utf8")), true);
console.log(fail ? `\n${fail} فحصًا فشل` : "\nنجحت كل الفحوص"); process.exit(fail ? 1 : 0);
