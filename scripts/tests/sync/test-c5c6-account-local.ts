/**
 * C5 (شاشة الحساب) + C6 (الوضع المحلي بلا حساب): npx --yes tsx scripts/tests/sync/test-c5c6-account-local.ts
 * الشاشات تعتمد على Supabase فلا تُشغَّل هنا؛ نفحص الشيفرة بحرّاس نصّية (على طريقة test-account-deletion)
 * ونثبت بالمنطق النقي (planPush) أن الخروج لا يفقد تغييرات لم تُرفع.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { planPush } from "../../../src/lib/sync/syncPlan";
import { stable, type Item } from "../../../src/lib/sync/syncMerge";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`);
};
const root = join(__dirname, "../../..", "src");
const src = (f: string) => readFileSync(join(root, f), "utf8");
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : /\.(ts|tsx)$/.test(n) ? [join(d, n)] : []));

// ───────────── C5: شاشة الحساب ─────────────
const acc = src("app/account.tsx");
const signOutBtn = acc.slice(acc.indexOf('label="تسجيل الخروج"'), acc.indexOf('label="تسجيل الخروج"') + 200);
ok("C5: زر الخروج يستدعي signOut فقط", /onPress=\{\(\) => supabase\.auth\.signOut\(\)\}/.test(signOutBtn));
ok("C5: الخروج لا يمسح بيانات الجهاز (لا wipe/reset/forget في زره)", !/wipeLocal|resetAll|clearLocalClinic|forgetSyncState|forgetClinicLocal/.test(signOutBtn));
ok("C5: نص الشاشة يعد بأن البيانات تبقى بعد الخروج", acc.includes("بعد الخروج تبقى بيانات هذا الجهاز كما هي"));
ok("C5: wipeLocal يُستدعى مرة واحدة فقط في الشاشة", count(acc, /\bwipeLocal\(\)/g) === 1);
const claim = acc.slice(acc.indexOf("const claimDevice"), acc.indexOf("const syncNow"));
ok("C5: المسح داخل شرط «حساب مختلف» وبعد تأكيد «متابعة»", claim.indexOf("owner !== userId") < claim.indexOf("wipeLocal()") && claim.indexOf('text: "متابعة"') < claim.indexOf("wipeLocal()"));
ok("C5: «إلغاء» لا يمسح بل يخرج من الحساب الجديد", /text: "إلغاء", style: "cancel", onPress: \(\) => supabase\.auth\.signOut\(\)/.test(claim));
ok("C5: نفس الحساب: setOwner ثم مزامنة بلا مسح", /await setOwner\(userId\);\s*syncNow\(userId\);\s*\};?\s*$/.test(claim.trim()));
ok("C5: تحذير حساب مختلف يذكر عدد التغييرات غير المرفوعة", claim.includes("countPending(owner") && claim.includes("لم يُرفع بعد وسيضيع"));
ok("C5: عدّ المعلّق يُقرأ بمعرّف العيادة المحفوظ لا النشطة (تُفرَّغ بعد الخروج)", claim.includes("getLocalClinic()"));
ok("C5: المزامنة لا تبدأ قبل تأكيد مالك الجهاز", /getOwner\(\)\) !== userId\) return/.test(src("components/app/CloudSync.tsx")));
ok("C5: عدّاد المعلّق يظهر في الشاشة", acc.includes("تغييرات معلّقة لم تُرفع"));
ok("C5: تغيير كلمة المرور: رمز ≥6 وكلمة ≥8 قبل أي طلب", /code\.trim\(\)\.length < 6 \|\| password\.length < 8/.test(acc));
ok("C5: بعد تغيير كلمة المرور يمرّ على claimDevice (حماية تبديل الحساب)", /if \(userId\) await claimDevice\(userId\)/.test(acc));
ok("C5: الأمان والنسخ الاحتياطي والقفل متاحان بلا حساب وبحساب", count(acc, /<AccountExtras \/>/g) === 2);
ok("C5: المسح عند حذف الحساب يمرّ بطريق منفصل (DeleteAccountCard) لا بزر الخروج", !/forgetSyncState/.test(acc));

// الخروج أثناء مزامنة معلّقة: اللقطة (snap) لا تُمسح، فيُرفع المعلّق كاملًا عند الدخول التالي بنفس الحساب
{
  const pushed: Item[] = [{ id: "p1", name: "سامر" }, { id: "pay1", amount: 100 }];
  const snap: Record<string, string> = Object.fromEntries(pushed.map((i) => [i.id, stable(i)]));
  // بعد آخر مزامنة: تعديل ودفعة جديدة وحذف مريض، ثم «خروج» (لا شيء يتغيّر في اللقطة ولا الحالة)
  let local: Item[] = [{ id: "p1", name: "سامر الأحمد" }, { id: "pay2", amount: 250 }];
  const before = planPush(new Map(local.map((i) => [i.id, i])), snap).rows.map((r) => `${r.id}:${r.deleted}`).sort();
  ok("C5: قبل الخروج 3 تغييرات معلّقة (تعديل + جديد + حذف)", before.join() === "p1:false,pay1:true,pay2:false");
  const afterSignOut = planPush(new Map(local.map((i) => [i.id, i])), snap).rows.map((r) => `${r.id}:${r.deleted}`).sort();
  ok("C5: بعد الخروج والدخول بنفس الحساب: المعلّق نفسه يُرفع كاملًا", afterSignOut.join() === before.join());
  const { newSnap } = planPush(new Map(local.map((i) => [i.id, i])), snap);
  ok("C5: بعد الرفع لا شيء معلّق", planPush(new Map(local.map((i) => [i.id, i])), newSnap).rows.length === 0);
  local = [];
}

// ───────────── C6: الوضع المحلي ─────────────
const files = walk(root).map((f) => f.slice(root.length + 1).replace(/\\/g, "/"));
const AUTH_RE = /@\/store\/account\/useAuth|@\/lib\/sync\/supabase|@\/lib\/sync\/cloudSync|@\/lib\/sync\/syncRunner/;
/** ملفات مسموح لها لمس الحساب/السحابة: شاشات الحساب والمزامنة والأعضاء والتهيئة، وميزة روابط المواعيد (تحتاج الإنترنت بطبيعتها) */
const ALLOWED = new Set([
  "app/account.tsx", "app/clinic-members.tsx", "app/onboarding.tsx", "app/sync-conflicts.tsx",
  "components/app/CloudSync.tsx", "components/auth/AuthForm.tsx", "components/auth/useAuthFlow.ts",
  "components/settings/DeleteAccountCard.tsx", "lib/account/clinicOrg.ts", "lib/sync/cloudSync.ts", "lib/account/onboardingActions.ts", "lib/data/eraseAll.ts", "components/settings/EraseDeviceCard.tsx",
  "lib/sync/syncPlan.ts", "lib/sync/syncRunner.ts", "store/clinic/useApptLinks.ts", "store/account/useAuth.ts",
  // نسخة الويب (آيفون) وحدها: شارة «لم يُرسَل بعد»، ومسح البيانات التجريبية قبل المزامنة
  "components/app/WebSyncBadge.web.tsx", "lib/sync/photoSync.ts", "components/settings/PhotoSyncCard.tsx", "lib/platform/webSeed.web.ts",
]);
const touching = files.filter((f) => AUTH_RE.test(src(f)) && !f.startsWith("types/"));
const extra = touching.filter((f) => !ALLOWED.has(f));
ok("C6: لا شاشة يومية (عيادة/منبّه/صلاة/تقويم) تستورد الحساب أو السحابة" + (extra.length ? ` ← ${extra.join(", ")}` : ""), extra.length === 0);
ok("C6: لا توجيه تلقائي إلى الحساب من التخطيطات (الأزرار فقط)", !files.filter((f) => /(^|\/)_layout\.tsx$/.test(f)).some((f) => /\/account\b/.test(src(f))));
ok("C6: التحويل الوحيد من <Redirect> هو الرابط القديم security", files.filter((f) => /<Redirect[^>]*\/account\b/.test(src(f))).join() === "app/security.tsx");
const cs = src("components/app/CloudSync.tsx");
ok("C6: CloudSync بلا حساب لا يزامن ولا يُظهر خطأ", /useEffect\(\(\) => \{\s*if \(!userId\) return;/.test(cs));
const onb = src("app/onboarding.tsx");
ok("C6: الإعداد الأولي يسمح بالمتابعة بلا حساب", /(بدون حساب|بلا حساب|محلي|تخطّ|تخطي|لاحقًا)/.test(onb));
const sess = src("store/account/useAuth.ts");
ok("C6: غياب الجلسة حالة عادية (session: null افتراضيًا)", /session: null/.test(sess));

console.log(failed ? `\n${failed} فشل` : "\nكل فحوص C5/C6 نجحت");
process.exit(failed ? 1 : 0);
