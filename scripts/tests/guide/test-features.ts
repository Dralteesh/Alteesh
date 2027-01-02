/** npx --yes tsx scripts/tests/guide/test-features.ts */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { FEATURES, INTERNAL_ROUTES } from "../../../src/lib/guide/features";
import { GUIDE_ITEMS } from "../../../src/lib/guide/featureGuide";
import { featuresMap } from "../../features-map";

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const routes = walk("src/app")
  .filter((p) => p.endsWith(".tsx") && !/_layout|\/\+|^src\/app\/planner\//.test(p))
  .map((p) => "/" + p.slice("src/app/".length, -4).replace("(tabs)/", ""))
  .map((r) => r.replace(/\/index$/, "") || "/");
const base = (h: string) => h.split("?")[0];
const listed = new Set([...FEATURES.map((f) => base(f.href)), ...INTERNAL_ROUTES]);
const tools = [...readFileSync("src/components/clinic/tools/ClinicToolsSheet.tsx", "utf8").matchAll(/path: "([^"]+)"/g)].map((m) => m[1]);
const map = "docs/launch/FEATURES-MAP.generated.md";

const cases: [string, string[]][] = [
  ["شاشة بلا إدخال في السجل", routes.filter((r) => !listed.has(r))],
  ["إدخال بلا شاشة", [...listed].filter((r) => !routes.includes(r))],
  ["أداة عيادة خارج السجل", tools.filter((t) => !listed.has(t))],
  ["رابط دليل خارج السجل", GUIDE_ITEMS.flatMap((g) => (g.href && !listed.has(base(g.href)) ? [g.href] : []))],
  ["مسار مكرر", FEATURES.map((f) => f.href).filter((h, i, a) => a.indexOf(h) !== i)],
  ["الخريطة قديمة (شغّل gen-features-map)", existsSync(map) && readFileSync(map, "utf8") === featuresMap() ? [] : [map]],
];
for (const [n, bad] of cases) console.log(bad.length ? `✗ ${n}: ${bad.join(" ")}` : `✓ لا ${n}`);
if (cases.some(([, b]) => b.length)) process.exit(1);
