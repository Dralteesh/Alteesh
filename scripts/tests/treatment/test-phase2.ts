/** مرحلة 2 (سجل التشخيصات): npx --yes tsx scripts/tests/treatment/test-phase2.ts */
import { DEFAULT_DIAGNOSES } from "../../../src/constants/diagnosis";
import { diagnosisList, makeRecord, parseOptions, planItemsFor, recordLabel, sortRecords } from "../../../src/lib/treatment/diagnosis";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` → ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`}`);
};
const dx = (id: string) => DEFAULT_DIAGNOSES.find((d) => d.id === id)!;

eq("الافتراضي عند null", diagnosisList(null) === DEFAULT_DIAGNOSES, true);
eq("القائمة الفارغة تبقى فارغة (لا تعود للافتراضي)", diagnosisList([]).length, 0);
eq("المخصّص يتقدّم", diagnosisList([{ id: "x", name: "س", scope: "general" }]).length, 1);
eq("معرّفات الكتالوج فريدة", new Set(DEFAULT_DIAGNOSES.map((d) => d.id)).size, DEFAULT_DIAGNOSES.length);
eq("خيارات: تنظيف وتكرار", parseOptions(" خفيف، متوسط ,خفيف\nشديد ،، "), ["خفيف", "متوسط", "شديد"]);

// السجلات
eq("سن بلا أسنان = خطأ", "error" in makeRecord(dx("dx-caries"), { teeth: [], date: "2026-12-20", id: "r" }), true);
const r1 = makeRecord(dx("dx-caries"), { teeth: ["16", "17", "16"], option: "عميق", note: " قرب اللب ", date: "2026-12-20", id: "r1" });
eq("سجل سن بخيار وملاحظة", "record" in r1 && r1.record, { id: "r1", date: "2026-12-20", defId: "dx-caries", name: "تسوس", teeth: ["16", "17"], option: "عميق", note: "قرب اللب" });
const r2 = makeRecord(dx("dx-gingivitis"), { teeth: ["11"], option: "غير موجود", date: "2026-12-20", id: "r2" });
eq("العام يتجاهل الأسنان والخيار الغريب", "record" in r2 && r2.record, { id: "r2", date: "2026-12-20", defId: "dx-gingivitis", name: "التهاب لثة" });
eq("وسم السجل", recordLabel(r1 && "record" in r1 ? r1.record : (null as never)), "تسوس (عميق) • 16، 17");
eq("ترتيب الأحدث أولًا", sortRecords([{ id: "a", date: "2026-01-01" }, { id: "b", date: "2026-03-01" }, { id: "c", date: "2026-03-01" }] as never).map((x) => x.id), ["c", "b", "a"]);

// توليد بنود الخطة
const prices = [{ id: "p", name: "حشوة", price: 50, currency: "base", active: true, createdAt: 0 }] as never;
const rec = "record" in r1 ? r1.record : (null as never);
const gen = planItemsFor(rec, dx("dx-caries"), prices, 1, []);
eq("بند لكل سن بسعر القائمة", gen.items.map((i) => [i.procedure, i.tooth, i.cost]), [["حشوة", "16", 50], ["حشوة", "17", 50]]);
const opens = [{ plan: {} as never, item: { id: "i", procedure: "حشوة", teeth: ["16"], cost: 1, done: false } }];
const gen2 = planItemsFor(rec, dx("dx-caries"), prices, 1, opens as never);
eq("يتخطى البند المفتوح المطابق", [gen2.items.map((i) => i.tooth), gen2.skipped], [["17"], 1]);
eq("بلا إجراء مقترح", planItemsFor(rec, dx("dx-bruxism"), prices, 1, []).reason, "no-procedure");
eq("إجراء لا يدخل الخطة", planItemsFor(rec, { id: "z", name: "ز", scope: "tooth", procedure: "تنظيف وتلميع" }, prices, 1, []).reason, "not-plan");
eq("بند محذوف من الكتالوج", planItemsFor(rec, undefined, prices, 1, []).reason, "no-procedure");

if (failed) process.exit(1);
console.log("كل الفحوص نجحت");
