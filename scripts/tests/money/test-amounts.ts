import { parseAmount, fmtMoney, setMoneyHidden } from "../../../src/lib/common/format";
import { canSeeMoney } from "../../../src/lib/account/permissions";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  if (got !== want) failed++;
  console.log(`${got === want ? "✓" : "✗"} ${name}: ${got}`);
};
const cases: [string, number][] = [["12,50", 12.5], ["12٫5", 12.5], ["1.250.000", 1250000], ["12,500", 12500], ["12.500", 12500], ["١٬٢٥٠٬٠٠٠", 1250000], ["۱۲۵۰", 1250], ["1,250.75", 1250.75], ["0.125", 0.125], ["1000 ل.س", 1000], [".5", 0.5], ["", 0]];
for (const [s, n] of cases) eq(s, parseAmount(s), n);
eq("ممرضة بلا منح", canSeeMoney({ role: "nurse" }), false);
eq("ممرضة بمنح الدفعات", canSeeMoney({ role: "nurse", grants: { payments: 1 } }), true);
eq("سكرتيرة", canSeeMoney("secretary"), true);
setMoneyHidden(true);
eq("الإخفاء", fmtMoney(5, "x"), "•••");
process.exit(failed ? 1 : 0);
