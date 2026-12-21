/** زر «إضافة ملف» بحسب إجراءات المريض. تشغيل: npx --yes tsx scripts/test-file-suggest.ts */
import { readFileSync } from "node:fs";
import { addableFiles, suggestFiles } from "../src/lib/fileSuggest";
let fail = 0;
const eq = (n: string, g: unknown, w: unknown) => { const ok = JSON.stringify(g) === JSON.stringify(w); if (!ok) fail++; console.log(`${ok ? "✓" : "✗"} ${n}${ok ? "" : `\n  got ${JSON.stringify(g)}\n  want ${JSON.stringify(w)}`}`); };
const none = { ortho: false, lab: false, perio: false };
eq("مريض حشوات عادي ← لا اقتراح", suggestFiles([], ["حشو ضوئي", "قلع"]), none);
eq("نوع تقويم ← ملف تقويم", suggestFiles(["ortho"], []), { ortho: true, lab: false, perio: false });
eq("تيجان أو زرع ← مخبر", [suggestFiles(["crowns"], []).lab, suggestFiles(["implant"], []).lab, suggestFiles(["endo", "pedo"], []).lab], [true, true, false]);
eq("إجراء لثة ← قياسات لثة", [suggestFiles([], ["تقليح وتجريف"]).perio, suggestFiles([], ["تنظيف جير"]).perio], [true, true]);
eq("الموجود لا يُقترح", addableFiles({ ortho: true, perio: true, lab: true }, { ortho: true, perio: false, lab: true }), { ortho: false, perio: true, lab: false });
const v = readFileSync("src/components/clinic/patient/OverviewSection.tsx", "utf8");
eq("الزر مشروط بـcanAddFile في العرضين", (v.match(/rwPat && canAddFile/g) ?? []).length, 2);
eq("ضمن test الشامل", /test-file-suggest\.ts/.test(readFileSync("package.json", "utf8")), true);
console.log(fail ? `\n${fail} فحصًا فشل` : "\nنجحت كل الفحوص"); process.exit(fail ? 1 : 0);
