/** npx --yes tsx scripts/tests/desktop/test-table-sort.ts */
import { readFileSync } from "node:fs";
import { ariaSort, nextSort, sortRows } from "../../../src/lib/desktop/tableSort";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const ids = (a: { id: string }[]) => a.map((x) => x.id).join(",");

ok("دورة الضغط: جديد ← تصاعدي ← تنازلي ← إلغاء", (() => {
  const a = nextSort(null, "n");
  const b = nextSort(a, "n");
  const c = nextSort(b, "n");
  return a?.dir === "asc" && b?.dir === "desc" && c === null;
})());
ok("firstDir=desc يبدأ تنازليًا ثم تصاعديًا ثم يُلغى", (() => {
  const a = nextSort(null, "n", "desc");
  const b = nextSort(a, "n", "desc");
  return a?.dir === "desc" && b?.dir === "asc" && nextSort(b, "n", "desc") === null;
})());
ok("عمود آخر يبدأ من جديد", nextSort({ key: "a", dir: "desc" }, "b")?.key === "b" && nextSort({ key: "a", dir: "desc" }, "b")?.dir === "asc");

const rows = [{ id: "a", n: 10 }, { id: "b", n: 9 }, { id: "c", n: null as number | null }, { id: "d", n: 9 }];
ok("أرقام تصاعديًا: عددي لا نصي، الفارغ آخرًا، مستقر", ids(sortRows(rows, (r) => r.n, { key: "n", dir: "asc" })) === "b,d,a,c");
ok("تنازليًا: الفارغ يبقى آخرًا أيضًا", ids(sortRows(rows, (r) => r.n, { key: "n", dir: "desc" })) === "a,b,d,c");
ok("بلا فرز: الترتيب الأصلي ونسخة جديدة", (() => {
  const r = sortRows(rows, (x) => x.n, null);
  return ids(r) === "a,b,c,d" && r !== rows;
})());
ok("الأصل لا يتغيّر", (() => {
  sortRows(rows, (r) => r.n, { key: "n", dir: "asc" });
  return ids(rows) === "a,b,c,d";
})());

const names = [{ id: "1", s: "ياسر" }, { id: "2", s: "أحمد" }, { id: "3", s: "احمد" }, { id: "4", s: "بسام" }];
const byName = ids(sortRows(names, (r) => r.s, { key: "s", dir: "asc" }));
ok("نصوص عربية: أحمد قبل بسام قبل ياسر", byName.indexOf("2") < byName.indexOf("4") && byName.indexOf("4") < byName.indexOf("1"));
const nums = [{ id: "x", s: "فاتورة 10" }, { id: "y", s: "فاتورة 2" }];
ok("الأرقام داخل النص عددية (2 قبل 10)", ids(sortRows(nums, (r) => r.s, { key: "s", dir: "asc" })) === "y,x");
ok("ariaSort", ariaSort({ key: "a", dir: "asc" }, "a") === "ascending" && ariaSort({ key: "a", dir: "desc" }, "a") === "descending" && ariaSort(null, "a") === "none");

const table = readFileSync("src/components/ui/DataTable.tsx", "utf8");
ok("الجدول بلا DOM (يعمل في بناء الأندرويد)", !/document\.|window\./.test(table));
const inv = readFileSync("src/components/bento/screens/InvoicesBento.tsx", "utf8");
const invTable = readFileSync("src/components/clinic/tables/InvoicesTable.tsx", "utf8");
ok("الفواتير تستعمل الجدول وتأكيد الحذف الموحّد", invTable.includes("<DataTable") && inv.includes("<InvoicesTable") && inv.includes("confirmAction(") && !inv.includes('Alert.alert("حذف الفاتورة"'));
if (failed) process.exit(1);
