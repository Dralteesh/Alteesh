/** npx --yes tsx scripts/tests/desktop/test-drawer-routes.ts */
import { existsSync, readFileSync } from "node:fs";
import { DRAWER_MIN_WIDTH, DRAWER_SCREENS, drawerMode, isDrawerPath } from "../../../src/lib/desktop/drawerRoutes";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const read = (p: string) => readFileSync(p, "utf8");

ok("درج على الويب بعرض كافٍ", drawerMode("web", DRAWER_MIN_WIDTH) && drawerMode("web", 1400));
ok("لا درج تحت العتبة", !drawerMode("web", DRAWER_MIN_WIDTH - 1));
ok("لا درج على أندرويد/آيفون مهما اتسعت الشاشة", !drawerMode("android", 2000) && !drawerMode("ios", 2000));
ok("مسار نموذج يُعرف بشرطة بادئة أو بدونها", isDrawerPath("/clinic/patient-form") && isDrawerPath("clinic/appointment-form/"));
ok("غير النماذج لا تُعدّ أدراجًا", !isDrawerPath("/clinic/patients") && !isDrawerPath("/clinic") && !isDrawerPath("/clinic/patient/12"));

const layout = read("src/app/_layout.tsx");
for (const name of DRAWER_SCREENS) {
  const file = `src/app/${name}.tsx`;
  ok(`${name}: الملف موجود`, existsSync(file));
  ok(`${name}: مسجَّل في _layout بخيارات الدرج`, layout.includes(`name="${name}" options={drawerOpts}`));
  ok(`${name}: مصدَّر بـwithDrawer(withAccess(…))`, /export default withDrawer\(withAccess\(/.test(read(file)));
}
ok("خيارات الدرج شفّافة فوق الشاشة السابقة", /presentation: "transparentModal"/.test(layout) && /backgroundColor: "transparent"/.test(layout));
ok("الدرج لا يضع aria-modal (حتى يعمل Esc للرجوع)", !/aria-modal\s*=|accessibilityViewIsModal/.test(read("src/components/ui/DrawerFrame.tsx")));
if (failed) process.exit(1);
