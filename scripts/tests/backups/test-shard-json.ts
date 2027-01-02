/** دمج قطع shardPieces يساوي JSON.stringify حرفيًا. npx --yes tsx scripts/tests/backups/test-shard-json.ts */
import { shardPieces } from "../../../src/lib/data/shardJson";

let fails = 0;
const eq = (name: string, v: any, g = 3) => {
  const ps = shardPieces(v, g);
  const ok = ps.join("") === JSON.stringify(v);
  if (!ok) {
    fails++;
    console.log("FAIL", name, ps.join(""), JSON.stringify(v));
  }
  return ps;
};
const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "مريض " + i, d: new Date(0 + i), u: undefined, n: [1, null] }));
for (const n of [0, 1, 3, 4, 7, 9, 10, 100]) {
  eq("n" + n, { state: { a: 1, patients: mk(n), b: "x", c: undefined, appts: mk(n + 2), z: [] }, version: 2 });
  eq("first" + n, { state: { patients: mk(n) }, version: 0 });
  eq("last" + n, { state: { s: 1, patients: mk(n) } });
}
eq("holes", { state: { l: [undefined, () => 1, 3, 4, 5, 6] }, version: 1 });
eq("scalar", 5);
eq("nostate", { a: [1, 2, 3, 4, 5, 6] });
eq("order", { version: 1, state: { p: mk(5) }, extra: { q: 1 } });
const a = shardPieces({ state: { patients: mk(10) }, version: 1 }, 3);
const b = shardPieces({ state: { patients: mk(10).map((p, i) => (i === 7 ? { ...p, name: "x" } : p)) }, version: 1 }, 3);
const changed = a.map((p, i) => p !== b[i]).filter(Boolean).length;
if (changed !== 1) {
  fails++;
  console.log("FAIL only one piece should change, got", changed);
}
console.log(fails ? `${fails} failed` : "shard-json OK");
process.exit(fails ? 1 : 0);
