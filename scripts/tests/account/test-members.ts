/**
 * اختبار العيادة والأعضاء (C1): npx --yes tsx scripts/tests/account/test-members.ts
 * - أدوار المالك والطبيب والسكرتارية والممرضة والمساعد (صلاحيات حقيقية من permissions.ts) وتخصيص المالك.
 * - دوال الدعوة والانضمام والإزالة والتخصيص في clinicOrg.ts: نستبدل zustand وAsyncStorage وsupabase بمحاكاة
 *   (لا تغيير في الكود المختبَر) ونفحص ما يُرسَل للخادم وما يُعرَض من أخطاء.
 * - نصوص الأدوار في شاشة الأعضاء لا تَعِد بما يخالف القالب الفعلي.
 * لا يغطي (يحتاج Supabase حقيقيًا): انتهاء الدعوة بعد 7 أيام، واستعمالها مرة واحدة، وفقد الوصول فور الإزالة.
 */
import { readFileSync } from "node:fs";
import Module from "module";

// ───── محاكاة الاعتماديات الثقيلة
type Res = { data?: any; error?: any };
type Call = { kind: "rpc" | "from"; name?: string; args?: any; table?: string; op?: string; filters?: [string, unknown][]; patch?: any };
const calls: Call[] = [];
const rpcResults: Record<string, Res | ((args: any) => Res)> = {};
const tableResults: Record<string, Res | ((q: any) => Res)> = {};
const settle = (r: Res | ((x: any) => Res) | undefined, x: any) => {
  const v = typeof r === "function" ? r(x) : (r ?? {});
  return { data: v.data ?? null, error: v.error ?? null };
};
const supabase = {
  rpc: async (name: string, args: any) => {
    calls.push({ kind: "rpc", name, args });
    return settle(rpcResults[name], args);
  },
  from: (table: string) => {
    const q: any = { table, op: "select", filters: [] as [string, unknown][] };
    const chain: any = {
      select: () => chain,
      update: (patch: any) => {
        q.op = "update";
        q.patch = patch;
        return chain;
      },
      eq: (col: string, val: unknown) => {
        q.filters.push([col, val]);
        return chain;
      },
      then: (res: any, rej: any) => {
        calls.push({ kind: "from", table, op: q.op, filters: [...q.filters], patch: q.patch });
        return Promise.resolve(settle(tableResults[table], q)).then(res, rej);
      },
    };
    return chain;
  },
};
const mem = new Map<string, string>();
const AsyncStorage = {
  getItem: async (k: string) => mem.get(k) ?? null,
  setItem: async (k: string, v: string) => void mem.set(k, v),
  removeItem: async (k: string) => void mem.delete(k),
};
const create = (init: (set: any, get: any) => any) => {
  let state: any;
  const subs = new Set<(s: any, prev: any) => void>();
  const set = (p: any) => {
    const prev = state;
    state = { ...state, ...(typeof p === "function" ? p(state) : p) };
    subs.forEach((f) => f(state, prev));
  };
  const get = () => state;
  state = init(set, get);
  const hook: any = (sel?: (s: any) => any) => (sel ? sel(state) : state);
  hook.getState = get;
  hook.setState = set;
  hook.subscribe = (f: (s: any, prev: any) => void) => (subs.add(f), () => subs.delete(f));
  return hook;
};
const M: any = Module;
const origLoad = M._load;
M._load = function (req: string, ...rest: any[]) {
  if (req === "zustand") return { create };
  if (req === "@react-native-async-storage/async-storage") return { __esModule: true, default: AsyncStorage };
  if (req === "@/lib/sync/supabase" || /lib[\\/]sync[\\/]supabase$/.test(req)) return { supabase };
  return origLoad.call(this, req, ...rest);
};
const org = require("../../../src/lib/account/clinicOrg");
const perms = require("../../../src/lib/account/permissions");
const { AREAS, AREA_IDS, ROLE_TEMPLATE, canAccess, diffFromTemplate, effectiveLevels, parseGrants, roleTemplate } = perms;
const { ROLE_LABEL, createInvite, joinClinic, removeMember, setMemberGrants, listMembers, listMemberGrants, renameClinic, orgError, useOrg } = org;

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};
const rejects = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e: any) {
    return String(e?.message ?? e);
  }
};
const reset = () => {
  calls.length = 0;
  mem.clear();
  for (const k of Object.keys(rpcResults)) delete rpcResults[k];
  for (const k of Object.keys(tableResults)) delete tableResults[k];
  useOrg.getState().reset();
};

type Who = Parameters<typeof canAccess>[0];
const T = (area: string) => AREAS.find((a: any) => a.id === area).tables[0] as string;
const rd = (who: Who, area: string) => canAccess(who, T(area), false);
const wr = (who: Who, area: string) => canAccess(who, T(area), true);

(async () => {
  // ───── (1) الأدوار: ما يقدر عليه كل دور فعلًا
  {
    const readOnly = (who: Who, areas: string[]) => areas.every((a) => rd(who, a) && !wr(who, a));
    const none = (who: Who, areas: string[]) => areas.every((a) => !rd(who, a) && !wr(who, a));
    const edit = (who: Who, areas: string[]) => areas.every((a) => rd(who, a) && wr(who, a));

    eq("المالك: كل مجال قراءة وكتابة، وجدول مجهول أيضًا", AREAS.filter((a: any) => a.id !== "analytics").every((a: any) => edit("owner", [a.id])) && canAccess("owner", "clinic_unknown", true), true);
    eq("المالك يرى الربح والإحصاءات", canAccess("owner", "@analytics"), true);
    eq("الطبيب: كل مجال قراءة وكتابة", AREAS.filter((a: any) => a.id !== "analytics").every((a: any) => edit("doctor", [a.id])), true);
    eq("الطبيب يرى الربح والإحصاءات", canAccess("doctor", "@analytics"), true);
    eq("جدول خارج المجالات: المالك والطبيب فقط", [canAccess("owner", "x_tbl"), canAccess("doctor", "x_tbl"), canAccess("secretary", "x_tbl"), canAccess("nurse", "x_tbl"), canAccess("assistant", "x_tbl")], [true, true, false, false, false]);

    eq("السكرتارية تعدّل: المرضى والمواعيد والجلسات والدفعات والمخبر والمخزون", edit("secretary", ["patients", "appointments", "sessions", "payments", "lab", "inventory"]), true);
    eq("السكرتارية ترى فقط: الخطط والأسعار والمصاريف والأدوية والإعدادات", readOnly("secretary", ["plans", "prices", "expenses", "drugs", "settings"]), true);
    eq("السكرتارية بلا: الوصفات والفحوص والموافقات والتعقيم والربح", none("secretary", ["rx", "medical", "consents", "sterilization"]) && !canAccess("secretary", "@analytics"), true);

    eq("الممرضة تعدّل: المرضى والجلسات والفحوص والتعقيم والمخزون", edit("nurse", ["patients", "sessions", "medical", "sterilization", "inventory"]), true);
    eq("الممرضة ترى فقط: المواعيد والوصفات والموافقات والمخبر", readOnly("nurse", ["appointments", "rx", "consents", "lab"]), true);
    eq("الممرضة بلا: الدفعات والمصاريف والخطط والأسعار والربح (0025)", none("nurse", ["payments", "expenses", "plans", "prices"]) && !canAccess("nurse", "@analytics"), true);

    const aLevels = Object.values(effectiveLevels("assistant", null)) as number[];
    eq("المساعد لا يعدّل شيئًا أبدًا", aLevels.every((l) => l <= 1), true);
    eq("المساعد يقرأ: المرضى والمواعيد والمخبر والمخزون والأسعار", readOnly("assistant", ["patients", "appointments", "lab", "inventory", "prices"]), true);
    eq("المساعد بلا: الجلسات والدفعات والخطط والوصفات والفحوص", none("assistant", ["sessions", "payments", "plans", "rx", "medical", "expenses"]), true);

    eq("الوضع المحلي (بلا حساب): لا قيود", [canAccess(null, "clinic_payments", true), canAccess(undefined, "@analytics")], [true, true]);
    eq("الربح والإحصاءات سقفها «يرى» (max=1)", AREAS.find((a: any) => a.id === "analytics").max, 1);
  }

  // ───── (2) تخصيص المالك (Grants)
  {
    eq("تخصيص يرفع: سكرتارية + وصفات «يرى»", [rd({ role: "secretary", grants: { rx: 1 } }, "rx"), wr({ role: "secretary", grants: { rx: 1 } }, "rx")], [true, false]);
    eq("تخصيص يخفض: سكرتارية بلا دفعات", rd({ role: "secretary", grants: { payments: 0 } }, "payments"), false);
    eq("تخصيص يخفض: ممرضة بلا جلسات", rd({ role: "nurse", grants: { sessions: 0 } }, "sessions"), false);
    eq("تخصيص يرفع: مساعد يعدّل المرضى", wr({ role: "assistant", grants: { patients: 2 } }, "patients"), true);
    eq("التخصيص لا يمسّ المجالات الأخرى", rd({ role: "assistant", grants: { patients: 2 } }, "payments"), false);
    eq("المالك لا يُخفَّض بتخصيص", wr({ role: "owner", grants: { patients: 0 } }, "patients"), true);
    eq("تخصيص null أو فارغ = قالب الدور", [effectiveLevels("nurse", null), effectiveLevels("nurse", {})], [roleTemplate("nurse"), roleTemplate("nurse")]);
    eq("parseGrants يهمل المفاتيح والمستويات الخاطئة", parseGrants({ patients: 5, foo: 1, rx: "2", lab: 1, plans: 0 }), { lab: 1, plans: 0 });
    eq("parseGrants: null ومصفوفة ونص ← فارغ", [parseGrants(null), parseGrants([1, 2]), parseGrants("x")], [{}, {}, {}]);
    // ذهاب وإياب: المستويات الكاملة ← تخصيص مختصر ← المستويات نفسها، لكل دور
    const samples = [{}, { rx: 1 }, { payments: 0, patients: 2 }, { sessions: 0, medical: 0, lab: 2 }];
    let rt = true;
    for (const role of ["doctor", "secretary", "assistant", "nurse"]) {
      for (const g of samples) {
        const full = effectiveLevels(role, g);
        rt = rt && JSON.stringify(effectiveLevels(role, diffFromTemplate(role, full))) === JSON.stringify(full);
      }
    }
    eq("diffFromTemplate: ذهاب وإياب لكل دور وعيّنة", rt, true);
    eq("تخصيص يساوي القالب لا يُحفظ (فارغ)", diffFromTemplate("secretary", effectiveLevels("secretary", { rx: 0 })), {});
    eq("التخصيص المختصر يحمل المخالف وحده", diffFromTemplate("nurse", { ...roleTemplate("nurse"), payments: 1 }), { payments: 1 });
  }

  // ───── (3) نصوص الأدوار في شاشة الأعضاء لا تَعِد بما يخالف القالب
  {
    const src = readFileSync("src/app/clinic-members.tsx", "utf8");
    const rows = [...src.matchAll(/\{ id: "(\w+)", label: "([^"]+)", hint: "([^"]+)" \}/g)].map((m) => ({ id: m[1], label: m[2], hint: m[3] }));
    eq("كل دور قابل للدعوة له نص (وبلا المالك)", rows.map((r) => r.id).sort(), Object.keys(ROLE_TEMPLATE).sort());
    eq("اسم كل دور في الشاشة = ROLE_LABEL", rows.every((r) => r.label === ROLE_LABEL[r.id]), true);
    const lv = (role: string, a: string) => roleTemplate(role)[a] as number;
    for (const r of rows) {
      const t = (areas: string[]) => areas.every((a) => lv(r.id, a) === 0);
      if (/بلا المال/.test(r.hint)) eq(`${r.id}: «بلا المال» ← لا دفعات ولا خطط ولا أسعار ولا مصاريف ولا ربح`, t(["payments", "plans", "prices", "expenses", "analytics"]), true);
      if (/بلا الدفعات/.test(r.hint)) eq(`${r.id}: «بلا الدفعات» ← لا دفعات ولا مصاريف ولا ربح`, t(["payments", "expenses", "analytics"]), true);
      if (/بلا البيانات الطبية/.test(r.hint)) eq(`${r.id}: «بلا البيانات الطبية» ← لا وصفات ولا فحوص ولا موافقات ولا تعقيم`, t(["rx", "medical", "consents", "sterilization"]), true);
      if (/^قراءة فقط/.test(r.hint)) eq(`${r.id}: «قراءة فقط» ← لا مجال بمستوى تعديل`, AREA_IDS.every((a: string) => lv(r.id, a) <= 1), true);
      if (/^كل الصلاحيات/.test(r.hint)) eq(`${r.id}: «كل الصلاحيات» ← كل المجالات تعديل`, AREA_IDS.every((a: string) => lv(r.id, a) === 2), true);
    }
    // ما يُذكر في «تعدّل ...» يجب أن يكون فعلًا بمستوى تعديل
    const nurse = rows.find((r) => r.id === "nurse")!;
    const editsPart = /تعدّل ([^،]+?)(?:،| وترى|$)/.exec(nurse.hint)?.[1] ?? "";
    const WORD_AREA: Record<string, string> = { المرضى: "patients", الجلسات: "sessions", الفحوص: "medical", التعقيم: "sterilization", المخزون: "inventory" };
    const claimed = editsPart.split(/ و|،/).map((w) => w.replace(/^و/, "").trim()).filter(Boolean);
    eq("الممرضة: كل ما يقول النص إنها «تعدّله» مستواه تعديل", claimed.length > 0 && claimed.every((w) => WORD_AREA[w] && lv("nurse", WORD_AREA[w]) === 2), true);
  }

  // ───── (4) دوال الدعوة والانضمام والإزالة
  {
    reset();
    rpcResults.create_invite = { data: "ABC123" };
    eq("createInvite: افتراضي 7 أيام وبلا تخصيص", [await createInvite("c1", "secretary"), calls[0]], ["ABC123", { kind: "rpc", name: "create_invite", args: { cid: "c1", member_role: "secretary", valid_days: 7 } }]);
    calls.length = 0;
    await createInvite("c1", "nurse", 3, { payments: 1 });
    eq("createInvite: التخصيص المسبق وعدد الأيام يُرسلان", calls[0].args, { cid: "c1", member_role: "nurse", valid_days: 3, member_grants: { payments: 1 } });
    rpcResults.create_invite = { error: new Error("owner only") };
    eq("createInvite: خطأ الخادم يُرمى (لا رمز وهمي)", await rejects(createInvite("c1", "doctor")), "owner only");

    reset();
    rpcResults.join_clinic = { data: "clinic-9" };
    eq("joinClinic: يقصّ المسافات ويرجع معرّف العيادة", [await joinClinic("  XY12Z9 \n"), calls[0].args], ["clinic-9", { invite_code: "XY12Z9" }]);
    rpcResults.join_clinic = { error: new Error("invalid or expired invite") };
    eq("joinClinic: رمز منتهٍ/مستعمل يُرمى", await rejects(joinClinic("BAD")), "invalid or expired invite");

    reset();
    await removeMember("c1", "u2");
    eq("removeMember: يرسل العيادة والعضو", calls[0], { kind: "rpc", name: "remove_member", args: { cid: "c1", target: "u2" } });
    rpcResults.remove_member = { error: new Error("cannot remove the owner") };
    eq("removeMember: إزالة المالك مرفوضة", orgError(await rejects(removeMember("c1", "owner1"))), "لا يمكن إزالة مالك العيادة.");

    reset();
    await setMemberGrants("c1", "u2", { rx: 1 });
    await setMemberGrants("c1", "u2", {});
    eq("setMemberGrants: التخصيص ثم «العودة لقالب الدور» بكائن فارغ", calls.map((c) => c.args), [{ cid: "c1", target: "u2", member_grants: { rx: 1 } }, { cid: "c1", target: "u2", member_grants: {} }]);
    rpcResults.set_member_grants = { error: new Error("cannot edit the owner") };
    eq("setMemberGrants: تعديل صلاحيات المالك مرفوض", orgError(await rejects(setMemberGrants("c1", "o", { patients: 0 }))), "صلاحيات المالك لا تُعدَّل.");

    reset();
    rpcResults.clinic_member_list = { data: [{ member_uid: "u1", member_role: "owner", display_name: "د. سامر", email: "s@x.com" }, { member_uid: "u2", member_role: "nurse", display_name: null, email: null }] };
    eq("listMembers: يحوّل الصفوف ويملأ الفارغ", await listMembers("c1"), [{ uid: "u1", role: "owner", name: "د. سامر", email: "s@x.com" }, { uid: "u2", role: "nurse", name: "", email: null }]);
    tableResults.clinic_member_grants = { data: [{ user_id: "u2", grants: { rx: 1, bogus: 2, patients: 9 } }, { user_id: "u3", grants: null }] };
    eq("listMemberGrants: ينظّف القيم الغريبة من الخادم", await listMemberGrants("c1"), { u2: { rx: 1 }, u3: {} });

    reset();
    tableResults.clinics = (q: any) => (q.filters.some(([c]: [string]) => c === "id") ? { data: [{ id: "c1" }] } : { data: [] });
    eq("renameClinic: اسم فارغ مرفوض قبل أي طلب", [await rejects(renameClinic("c1", "   ")), calls.length], ["اكتب اسمًا للعيادة", 0]);
    await renameClinic("c1", "  عيادة النور ");
    eq("renameClinic: يقصّ الاسم ويحدّث العيادة المطلوبة", [calls[0].patch, calls[0].filters], [{ name: "عيادة النور" }, [["id", "c1"]]]);
    tableResults.clinics = { data: [] };
    eq("renameClinic: لغير المالك (لا صف مُحدَّث) ← «للمالك فقط»", orgError(await rejects(renameClinic("c1", "اسم"))), "هذه العملية للمالك فقط.");
  }

  // ───── (5) رسائل الأخطاء
  {
    const cases: [string, string][] = [
      ["invalid or expired invite", "رمز الدعوة غير صحيح أو منتهٍ أو مستعمل."],
      ["owner only", "هذه العملية للمالك فقط."],
      ["cannot remove the owner", "لا يمكن إزالة مالك العيادة."],
      ["not a member", "لم تعد عضوًا في هذه العيادة."],
      ["cannot edit the owner", "صلاحيات المالك لا تُعدَّل."],
      ["bad grants", "تخصيص الصلاحيات غير صالح."],
      ["Could not find the function set_member_grants in the schema cache", "ميزة تخصيص الصلاحيات تحتاج تشغيل الترحيل 0022 في Supabase أولًا."],
      ["relation clinic_member_grants does not exist", "ميزة تخصيص الصلاحيات تحتاج تشغيل الترحيل 0022 في Supabase أولًا."],
      ["some other db failure", "some other db failure"],
    ];
    for (const [m, want] of cases) eq(`orgError: ${m}`, orgError(new Error(m)), want);
    eq("orgError: بلا رسالة ← نص عام", [orgError(undefined), orgError({})], ["حدث خطأ غير متوقع", "[object Object]"]);
  }

  // ───── (6) تحميل العيادات والعيادة النشطة
  {
    const row = (id: string, role: string, owner: string, name = "عيادة " + id) => ({ clinic_id: id, role, clinics: { id, name, owner_id: owner } });
    const load = (uid = "u1", force = true) => useOrg.getState().load(uid, force);

    reset();
    tableResults.clinic_members = { data: [row("a", "doctor", "o9"), row("b", "owner", "u1")] };
    tableResults.clinic_member_grants = { data: [{ clinic_id: "a", grants: { rx: 0, junk: 3 } }] };
    await load();
    let s = useOrg.getState();
    eq("بلا اختيار محفوظ: عيادته كمالك أولًا", s.activeId, "b");
    eq("تخصيصاتي تُقرأ وتُنظَّف لكل عيادة", s.clinics.map((c: any) => [c.id, c.role, c.grants]), [["a", "doctor", { rx: 0 }], ["b", "owner", {}]]);
    eq("العيادة النشطة تُحفظ محليًا", mem.get("dp.cloud.clinic.active"), "b");

    mem.set("dp.cloud.clinic.active", "a");
    await load();
    eq("الاختيار المحفوظ يغلب", useOrg.getState().activeId, "a");
    eq("active() ترجع معلومات العيادة النشطة", useOrg.getState().active()?.name, "عيادة a");

    mem.set("dp.cloud.clinic.active", "محذوفة");
    await load();
    eq("اختيار محفوظ لعيادة لم تعد موجودة ← يعود لعيادته", useOrg.getState().activeId, "b");

    reset();
    tableResults.clinic_members = { data: [row("a", "secretary", "o9"), row("z", "assistant", "o8")] };
    await load();
    eq("بلا عيادة كمالك ← أول عيادة", useOrg.getState().activeId, "a");

    reset();
    tableResults.clinic_members = { data: [row("a", "nurse", "o9")] };
    tableResults.clinic_member_grants = { error: new Error("schema cache") };
    await load();
    eq("فشل قراءة التخصيصات (0022 غير مطبَّق) ← قالب الدور بلا خطأ", useOrg.getState().clinics[0].grants, {});

    reset();
    tableResults.clinic_members = { data: [{ clinic_id: "x", role: "doctor", clinics: null }, row("a", "doctor", "o9")] };
    await load();
    eq("عضوية بلا بيانات عيادة تُتجاهل", useOrg.getState().clinics.map((c: any) => c.id), ["a"]);

    reset();
    let n = 0;
    tableResults.clinic_members = () => (n++ === 0 ? { data: [] } : { data: [row("new", "owner", "u1", "العيادة")] });
    rpcResults.create_clinic = { data: "new" };
    await load();
    eq("حساب بلا عيادة ← تُنشأ عيادته الشخصية «العيادة»", [calls.filter((c) => c.name === "create_clinic").map((c) => c.args), useOrg.getState().activeId], [[{ clinic_name: "العيادة" }], "new"]);

    reset();
    tableResults.clinic_members = { error: new Error("network") };
    eq("خطأ الشبكة يُرمى ولا يمسح الحالة", [await rejects(load()), useOrg.getState().clinics.length], ["network", 0]);

    reset();
    tableResults.clinic_members = { data: [row("a", "owner", "u1")] };
    await load("u1", true);
    const before = calls.length;
    await load("u1", false);
    eq("تحميل متكرر خلال دقيقة بلا force لا يطلب من الخادم", calls.length, before);
    await load("u1", true);
    eq("force يتجاوز الذاكرة المؤقتة", calls.length > before, true);
  }

  if (failed) {
    console.log(`\n${failed} فحص فشل`);
    process.exit(1);
  }
  console.log("\nكل فحوص العيادة والأعضاء نجحت");
})();
