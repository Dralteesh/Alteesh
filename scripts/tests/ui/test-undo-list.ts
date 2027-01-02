/** «تراجع» عن الحذف يعيد العنصر إلى مكانه: npx --yes tsx scripts/tests/ui/test-undo-list.ts */
import { restoreAt } from "../../../src/lib/common/undoList";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const L = (...ids: string[]) => ids.map((id) => ({ id }));
const ids = (l: { id: string }[]) => l.map((x) => x.id);

const orig = L("a", "b", "c", "d");
const without = (id: string) => orig.filter((x) => x.id !== id);

eq("من الوسط يعود لمكانه", ids(restoreAt(without("b"), orig[1], 1)), ["a", "b", "c", "d"]);
eq("الأول يعود أولًا", ids(restoreAt(without("a"), orig[0], 0)), ["a", "b", "c", "d"]);
eq("الأخير يعود أخيرًا", ids(restoreAt(without("d"), orig[3], 3)), ["a", "b", "c", "d"]);
eq("قائمة أصبحت فارغة", ids(restoreAt([], orig[0], 0)), ["a"]);
eq("القائمة قصرت (حُذف غيره أثناء المهلة) ← يُضاف في الآخر", ids(restoreAt(L("a"), orig[3], 3)), ["a", "d"]);
eq("فهرس سالب ← في الأول", ids(restoreAt(L("a", "b"), orig[2], -5)), ["c", "a", "b"]);
eq("فهرس NaN ← في الأول", ids(restoreAt(L("a", "b"), orig[2], NaN)), ["c", "a", "b"]);

const already = L("a", "b");
eq("موجود أصلًا ← لا تكرار ولا تغيير", restoreAt(already, orig[0], 0) === already, true);

const src = L("x", "y");
const copy = [...src];
restoreAt(src, orig[0], 0);
eq("لا يعدّل القائمة الأصلية", src, copy);

const tick = L("p1", "p2", "p3");
let live = tick.filter((x) => x.id !== "p2");
live = live.filter((x) => x.id !== "p3");
live = restoreAt(live, tick[1], 1);
live = restoreAt(live, tick[2], 2);
eq("حذفان ثم تراجعان بترتيب عكسي", ids(live), ["p1", "p2", "p3"]);

if (failed) {
  console.log(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات التراجع نجحت");
