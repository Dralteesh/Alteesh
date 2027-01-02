/**
 * اختبار مصفوفة الصلاحيات (دور × جدول × قراءة/كتابة + تخصيص لكل عضو): npx --yes tsx scripts/tests/account/test-permissions.ts
 * (1) المجالات والقوالب في الواجهة تطابق حرفيًا ما في الترحيل 0022 (perm_area وrole_template وperm_areas).
 * (2) الأدوار الأربعة القديمة بلا تخصيص تطابق منطق 0017 الحرفي (لا تراجع سلوكيًا).
 * (3) النموذج الجديد (قالب + تخصيص) محاكى من نص 0022 يطابق canAccess في كل الخلايا، مع تخصيصات عشوائية ثابتة.
 * (4) دوال المساعدة (parseGrants وdiffFromTemplate وeffectiveLevels) وقواعد ثابتة. أي فشل يوقف البناء.
 */
import { readFileSync, readdirSync } from "node:fs";
import { AREAS, AREA_IDS, PATH_TABLE, ROLE_TEMPLATE, canAccess, diffFromTemplate, effectiveLevels, levelOf, parseGrants, roleTemplate, type AreaId, type Grants, type Level } from "../../../src/lib/account/permissions";

let failed = 0;
/** تطبيع: ترتيب مفاتيح الكائنات لا يهم */
const canon = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as object).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canon(x)])) : v;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(canon(got)) === JSON.stringify(canon(want));
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

const dir = "supabase/migrations";
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const sqlOf = (f: string) => readFileSync(`${dir}/${f}`, "utf8");
const sorted = <T,>(a: T[]) => [...a].sort();
const bodyOf = (src: string, sig: string) => {
  const i = src.indexOf(sig);
  const j = src.indexOf("$$", i);
  return src.slice(j + 2, src.indexOf("$$", j + 2));
};

// ───── (1) مطابقة 0022 ─────
const defining = files.filter((f) => /function private\.perm_area\(/.test(sqlOf(f))).pop()!;
const src22 = sqlOf(defining);
eq("0022 يعرّف المجالات والقوالب والدالة", [!!defining, /function private\.clinic_can\(/.test(src22), /function private\.role_template\(/.test(src22)], [true, true, true]);

const areasSql = [...bodyOf(src22, "function private.perm_areas()").matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
eq("perm_areas = AREA_IDS (نفس المجموعة)", sorted(areasSql), sorted(AREA_IDS));

const areaSqlMap: Record<string, string> = {};
for (const m of bodyOf(src22, "function private.perm_area(tbl text)").matchAll(/when '([^']+)' then '([a-z]+)'/g)) areaSqlMap[m[1]] = m[2];
const areaTsMap: Record<string, string> = {};
for (const a of AREAS) for (const t of a.tables) areaTsMap[t] = a.id;
eq("perm_area = جداول AREAS (جدول ← مجال)", Object.fromEntries(Object.entries(areaSqlMap).sort()), Object.fromEntries(Object.entries(areaTsMap).sort()));

const tplSql: Record<string, Record<string, number>> = {};
const tplFile = files.filter((f) => /function private\.role_template\(/.test(sqlOf(f))).pop()!;
for (const m of bodyOf(sqlOf(tplFile), "function private.role_template(r text)").matchAll(/when '([a-z]+)' then\s*'(\{[^']*\})'::jsonb/g)) tplSql[m[1]] = JSON.parse(m[2]);
eq("role_template = ROLE_TEMPLATE (كل دور وكل مجال)", tplSql, JSON.parse(JSON.stringify(ROLE_TEMPLATE)));
eq("كل قالب يغطي كل المجالات", Object.values(ROLE_TEMPLATE).map((t) => Object.keys(t).length), Object.values(ROLE_TEMPLATE).map(() => AREA_IDS.length));
eq("الأدوار في CHECK (الأعضاء والدعوات) تشمل ممرضة", [/role in \('owner','doctor','secretary','assistant','nurse'\)/.test(src22), /role in \('doctor','secretary','assistant','nurse'\)/.test(src22)], [true, true]);

// ───── (2) الأدوار القديمة = 0017 حرفيًا ─────
const src17 = sqlOf(files.find((f) => f.startsWith("0017_"))!);
const fn17 = src17.slice(src17.indexOf("function private.clinic_can("));
const body17 = fn17.slice(0, fn17.indexOf("$$;", fn17.indexOf("$$") + 2));
const lists = (chunk: string) => [...chunk.matchAll(/tbl in \(([^)]*)\)/g)].map((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
const secBlock = body17.slice(body17.indexOf("r = 'secretary'"), body17.indexOf("r = 'assistant'"));
const asstBlock = body17.slice(body17.indexOf("r = 'assistant'"));
const [secRW, secRead] = lists(secBlock).map((l) => new Set(l));
const [asstRead] = lists(asstBlock).map((l) => new Set(l));
eq("منطق 0017 المرجعي مقروء", [secRW.size > 0, secRead.size > 0, asstRead.size > 0], [true, true, true]);
const legacy = (role: string, tbl: string, write: boolean) => {
  if (role === "owner" || role === "doctor") return true;
  if (role === "secretary") return secRW.has(tbl) || (secRead.has(tbl) && !write);
  if (role === "assistant") return !write && asstRead.has(tbl);
  return false;
};

const tables = new Set<string>(["clinic_unknown_table"]);
for (const f of files) for (const m of sqlOf(f).matchAll(/create table[^(;]*?public\.(clinic_[a-z_]+)/gi)) tables.add(m[1]);
for (const s of [secRW, secRead, asstRead]) for (const t of s) tables.add(t);
for (const t of Object.values(PATH_TABLE)) if (t !== "@analytics") tables.add(t);
for (const a of AREAS) for (const t of a.tables) if (t !== "@analytics") tables.add(t);
// جداول ليست بيانات عيادة قابلة للمزامنة بصلاحيات الأدوار (إدارة بدوال RPC للمالك فقط أو بسياسات خاصة)
for (const t of ["clinic_members", "clinic_invites", "clinic_audit", "clinic_appt_links", "clinic_member_grants"]) tables.delete(t);

const roles4 = ["owner", "doctor", "secretary", "assistant"] as const;
let cells = 0;
const diffsLegacy: string[] = [];
for (const r of roles4) for (const t of tables) for (const w of [false, true]) {
  cells++;
  if (canAccess(r, t, w) !== legacy(r, t, w)) diffsLegacy.push(`${r}/${t}/${w ? "write" : "read"}`);
}
eq(`الأدوار الأربعة القديمة بلا تخصيص = 0017 حرفيًا (${cells} خلية)`, diffsLegacy, []);
eq("كل جدول عيادة معروف مجاله (عدا غير المعروف)", [...tables].filter((t) => t !== "clinic_unknown_table" && !areaTsMap[t]), []);

// ───── (3) النموذج الجديد محاكى من نص 0022 ─────
const serverNew = (role: string, grants: Grants | null, tbl: string, write: boolean) => {
  if (role === "owner") return true;
  const a = areaSqlMap[tbl];
  if (!a) return role === "doctor";
  const lvl = grants?.[a as AreaId] ?? tplSql[role]?.[a] ?? 0;
  return lvl >= (write ? 2 : 1);
};
// مولّد عشوائي ثابت (للتكرار)
let seed = 20261220;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const randGrants = (): Grants => {
  const g: Grants = {};
  for (const a of AREA_IDS) if (rnd() < 0.35) g[a] = Math.floor(rnd() * 3) as Level;
  return g;
};
const rolesAll = ["doctor", "secretary", "assistant", "nurse"] as const;
const allTables = [...tables, "@analytics"];
let cells2 = 0;
const diffsNew: string[] = [];
for (let k = 0; k < 40; k++) {
  const g = k === 0 ? null : randGrants();
  for (const r of rolesAll) for (const t of allTables) for (const w of [false, true]) {
    cells2++;
    const got = canAccess(g ? { role: r, grants: g } : r, t, w);
    if (got !== serverNew(r, g, t, w)) diffsNew.push(`${r}/${t}/${w ? "w" : "r"}/${JSON.stringify(g)}`);
  }
}
eq(`الواجهة تطابق محاكاة الخادم مع تخصيصات عشوائية (${cells2} خلية)`, diffsNew.slice(0, 5), []);

// ───── (4) قواعد ثابتة ودوال مساعدة ─────
eq("لا دور = بلا قيود", [canAccess(null, "clinic_payments", true), canAccess(undefined, "@analytics")], [true, true]);
eq("@analytics: المالك والطبيب فقط افتراضيًا", [...roles4, "nurse" as const].map((r) => canAccess(r, "@analytics")), [true, true, false, false, false]);
eq("دور غير معروف يُمنع (والنص الفارغ يُعامل كبلا دور)", [canAccess("hacker" as any, "clinic_patients"), canAccess("" as any, "clinic_patients")], [false, true]);
eq("المالك والطبيب (بلا تخصيص) يكتبون كل جدول", [...tables].filter((t) => !canAccess("owner", t, true) || !canAccess("doctor", t, true)), []);
eq("المساعد لا يكتب أي جدول", [...tables].filter((t) => canAccess("assistant", t, true)), []);
eq("السكرتارية لا ترى السجل الطبي", ["clinic_perio_charts", "clinic_ortho_cases", "clinic_dental_exams", "clinic_consents", "clinic_prescriptions", "clinic_sterilization"].filter((t) => canAccess("secretary", t)), []);
eq("المساعد لا يرى المالية", ["clinic_payments", "clinic_invoices", "clinic_expenses", "clinic_install_plans", "clinic_treatment_plans"].filter((t) => canAccess("assistant", t)), []);
eq("السكرتارية لا تكتب الأسعار والخطط والمصروفات والأدوية", ["clinic_price_list", "clinic_packages", "clinic_treatment_plans", "clinic_expenses", "clinic_drugs", "clinic_settings"].filter((t) => canAccess("secretary", t, true)), []);
eq("الممرضة: تكتب المرضى والجلسات والفحوص والتعقيم، ولا ترى المال", [
  canAccess("nurse", "clinic_patients", true), canAccess("nurse", "clinic_sessions", true), canAccess("nurse", "clinic_perio_charts", true), canAccess("nurse", "clinic_sterilization", true),
  canAccess("nurse", "clinic_payments"), canAccess("nurse", "clinic_expenses"), canAccess("nurse", "clinic_invoices"),
], [true, true, true, true, false, false, false]);
eq("الممرضة ترى الوصفات والمواعيد ولا تكتبها", [canAccess("nurse", "clinic_prescriptions"), canAccess("nurse", "clinic_prescriptions", true), canAccess("nurse", "clinic_appointments"), canAccess("nurse", "clinic_appointments", true)], [true, false, true, false]);
eq("المالك لا يتأثر بأي تخصيص", canAccess({ role: "owner", grants: { patients: 0, payments: 0 } }, "clinic_payments", true), true);
eq("تخصيص يضيّق الطبيب، والجدول المجهول يبقى له", [canAccess({ role: "doctor", grants: { payments: 0 } }, "clinic_payments"), canAccess({ role: "doctor", grants: { payments: 0 } }, "clinic_unknown_table", true)], [false, true]);
eq("تخصيص يوسّع السكرتارية (الوصفات) ويبقي بقية قالبها", [canAccess({ role: "secretary", grants: { rx: 2 } }, "clinic_prescriptions", true), canAccess({ role: "secretary", grants: { rx: 2 } }, "clinic_patients", true), canAccess({ role: "secretary", grants: { rx: 2 } }, "clinic_perio_charts")], [true, true, false]);
eq("ClinicInfo يصلح كـWho مباشرة", canAccess({ id: "c", name: "x", ownerId: "o", role: "assistant", grants: { payments: 1 } } as any, "clinic_payments"), true);
eq("تخصيص بلا grants (undefined/null) = القالب", [canAccess({ role: "secretary" }, "clinic_payments", true), canAccess({ role: "secretary", grants: null }, "clinic_prescriptions")], [true, false]);

eq("parseGrants يقبل المعروف ويهمل الباقي", parseGrants({ payments: 0, rx: 2, analytics: 1, nonsense: 1, lab: 3, plans: "1", sessions: 1.5, drugs: null }), { payments: 0, rx: 2, analytics: 1 });
eq("parseGrants بمدخل غير كائن", [parseGrants(null), parseGrants("x"), parseGrants([1, 2]), parseGrants(undefined)], [{}, {}, {}, {}]);
eq("effectiveLevels بلا تخصيص = القالب", (["secretary", "nurse", "assistant", "doctor"] as const).map((r) => effectiveLevels(r, null)), (["secretary", "nurse", "assistant", "doctor"] as const).map((r) => roleTemplate(r)));
eq("diffFromTemplate بلا تغيير = فارغ", (["secretary", "nurse", "assistant", "doctor"] as const).map((r) => diffFromTemplate(r, effectiveLevels(r, null))), [{}, {}, {}, {}]);
{
  const g: Grants = { payments: 0, rx: 2, analytics: 1 };
  eq("دورة تخصيص كاملة: مستويات ← فرق ← نفس التخصيص", diffFromTemplate("secretary", effectiveLevels("secretary", g)), { rx: 2, analytics: 1, payments: 0 });
  // تخصيص يساوي القالب يُحذف من الفرق (لا يُخزَّن بلا فائدة)
  eq("تخصيص يطابق القالب لا يُخزَّن", diffFromTemplate("secretary", effectiveLevels("secretary", { payments: 2, rx: 2 })), { rx: 2 });
}
eq("levelOf للمالك دائمًا 2", AREA_IDS.map((a) => levelOf("owner", { [a]: 0 }, a)), AREA_IDS.map(() => 2));
eq("حد أقصى لمجال analytics = 1 وبقية المجالات 2", AREAS.filter((a) => a.max === 1).map((a) => a.id), ["analytics"]);
eq("كل مجال له مجموعة معروفة وجدول واحد على الأقل", AREAS.filter((a) => !a.group || a.tables.length === 0).map((a) => a.id), []);

// مسارات الشاشات: كل مسار يشير إلى جدول معروف (أو @analytics)، والتحليلات لا تصل السكرتارية
eq("PATH_TABLE: كل الجداول معروفة", Object.entries(PATH_TABLE).filter(([, t]) => t !== "@analytics" && !/^clinic_/.test(t)), []);
eq("PATH_TABLE: كل جدول ضمن مجال", Object.values(PATH_TABLE).filter((t) => !areaTsMap[t]), []);
eq("الربح والرؤى محجوبان عن غير المالك/الطبيب", ["/clinic/profit", "/clinic/insights"].map((p) => canAccess("secretary", PATH_TABLE[p])), [false, false]);
eq("لا تكرار لجدول في مجالين", sorted(AREAS.flatMap((a) => a.tables)).filter((t, i, arr) => arr.indexOf(t) !== i), []);

if (failed) {
  console.error(`\n${failed} اختبار فشل`);
  process.exit(1);
}
console.log("\nكل اختبارات الصلاحيات نجحت");
