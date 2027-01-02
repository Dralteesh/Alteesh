import { readFileSync } from "node:fs";
import { FEATURES } from "../src/lib/guide/features";
import { GUIDE_ITEMS } from "../src/lib/guide/featureGuide";
import { isHiddenRoute } from "../src/lib/guide/launchHidden";

/** خريطة الوصول: طريقة الوصول من الدليل، وإلا من أدوات العيادة، وإلا من البحث */
export function featuresMap(): string {
  const tools = readFileSync("src/components/clinic/tools/ClinicToolsSheet.tsx", "utf8");
  const rows = FEATURES.map((f) => {
    const how = GUIDE_ITEMS.find((g) => g.href === f.href)?.where ?? (tools.includes(`path: "${f.href}"`) ? "ضغط مطوّل على تبويب العيادة" : "الرئيسية ← زر البحث");
    return `| ${f.title} | \`${f.href}\` | ${how} | ${isHiddenRoute(f.href) ? "مخفي" : "ظاهر"} |`;
  });
  return `# خريطة الوصول (مولَّدة، لا تعدّلها يدويًا)\n\n| الميزة | المسار | الوصول | الحالة |\n|---|---|---|---|\n${rows.join("\n")}\n`;
}
