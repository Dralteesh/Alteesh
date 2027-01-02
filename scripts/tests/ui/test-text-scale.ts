/** «حجم الخط»: npx tsx scripts/tests/ui/test-text-scale.ts */
import { scaledType } from "../../../src/lib/theme/textScale";
import { swapInk } from "../../../src/lib/theme/textInk";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` — ${JSON.stringify(got)} بدل ${JSON.stringify(want)}`}`);
};

eq("العادي لا يغيّر شيئًا", scaledType({ scale: 1, classPx: 14, fontSize: 15 }), null);
eq("fontSize الصريح يكبر", scaledType({ scale: 1.3, classPx: null, fontSize: 15 }), { fontSize: 20 });
eq("ومعه ارتفاع السطر", scaledType({ scale: 1.3, classPx: null, fontSize: 15, lineHeight: 22 }), { fontSize: 20, lineHeight: 29 });
eq("صريح فوق صنف: السطر يكبر معه", scaledType({ scale: 1.3, classPx: 14, fontSize: 13 }), { fontSize: 17, lineHeight: 27 });
eq("صنف الحجم كما كان", scaledType({ scale: 1.15, classPx: 16 }), { fontSize: 18, lineHeight: 28 });
eq("نص بلا حجم يكبر من 14", scaledType({ scale: 1.3, classPx: null }), { fontSize: 18 });
eq("نص داخل نص يرث أباه", scaledType({ scale: 1.3, classPx: null, nested: true }), null);
eq("الأرقام الكبيرة لا تكبر", scaledType({ scale: 1.3, classPx: null, fontSize: 56 }), null);
eq("الشاشات المجمّدة كما هي", scaledType({ scale: 1.3, classPx: null, fontSize: 13, keepExplicit: true }), null);

eq("العيادة: الصغير يكبر دون إعداد", scaledType({ scale: 1, classPx: null, fontSize: 11, readable: true }), { fontSize: 14 });
eq("العيادة: صنف text-xs", scaledType({ scale: 1, classPx: 12, readable: true }), { fontSize: 14, lineHeight: 21 });
eq("العيادة: الكبير كما هو", scaledType({ scale: 1, classPx: null, fontSize: 17, readable: true }), null);
eq("لون: الكحلي لا يغيّر", swapInk("#0A3A5A", "navy"), null);
eq("لون: أسود", swapInk("#0A3A5A", "black"), "#000000");
eq("لون: الأبيض لا يُمسّ", swapInk("#FFFFFF", "black"), null);

console.log(failed ? `\n✗ فشل ${failed}` : "\n✓ حجم الخط سليم");
process.exit(failed ? 1 : 0);
