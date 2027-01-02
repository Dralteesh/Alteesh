/**
 * اختبار الحقول المحلية فقط (توقيع المريض في الموافقات لا يُرفع للسحابة ولا يضيع عند الدمج):
 * npx --yes tsx scripts/tests/sync/test-local-only.ts   — بلا npm install (listSlice نقية).
 */
import { readFileSync } from "node:fs";
import { listSlice } from "../../../src/lib/sync/listSlice";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `\n    got:  ${JSON.stringify(got)}\n    want: ${JSON.stringify(want)}`}`);
};

type S = { items: any[] };
const mkStore = (items: any[]) => {
  let state: S = { items };
  return {
    getState: () => state,
    setState: (fn: (s: S) => Partial<S>) => {
      state = { ...state, ...fn(state) };
    },
  };
};
const SIG = { w: 10, h: 5, paths: ["M0 0L1 1"] };

// 1) الرفع: التوقيع لا يظهر في get ولا يُعدَّل المتجر المحلي
{
  const st = mkStore([{ id: "a", title: "x", signature: SIG }, { id: "b", title: "y" }]);
  const sl = listSlice<S>("clinic_consents", st, "items", ["signature"]);
  eq("get: بلا signature", sl.get(), [{ id: "a", title: "x" }, { id: "b", title: "y" }]);
  eq("get: المتجر المحلي ما زال يحمل التوقيع", st.getState().items[0].signature, SIG);
}

// 2) الدمج: نسخة السحابة (بلا توقيع) لا تمحو التوقيع المحلي
{
  const st = mkStore([{ id: "a", title: "old", signature: SIG }]);
  const sl = listSlice<S>("clinic_consents", st, "items", ["signature"]);
  sl.merge([{ id: "a", title: "new" }], []);
  eq("merge: التوقيع المحلي باقٍ والعنوان محدَّث", st.getState().items, [{ id: "a", title: "new", signature: SIG }]);
}

// 3) الدمج: لو جاء توقيع من السحابة (صف قديم) يُهمل ويبقى المحلي
{
  const st = mkStore([{ id: "a", title: "old", signature: SIG }]);
  const sl = listSlice<S>("clinic_consents", st, "items", ["signature"]);
  sl.merge([{ id: "a", title: "new", signature: { w: 1, h: 1, paths: ["evil"] } }], []);
  eq("merge: توقيع السحابة يُهمل", st.getState().items[0].signature, SIG);
}

// 4) عنصر محلي بلا توقيع لا يُنشأ له حقل فارغ
{
  const st = mkStore([{ id: "a", title: "old" }]);
  const sl = listSlice<S>("clinic_consents", st, "items", ["signature"]);
  sl.merge([{ id: "a", title: "new" }], []);
  eq("merge: لا حقل signature مختلَق", st.getState().items, [{ id: "a", title: "new" }]);
}

// 5) حذف وإضافة
{
  const st = mkStore([{ id: "a", signature: SIG }, { id: "b" }]);
  const sl = listSlice<S>("clinic_consents", st, "items", ["signature"]);
  sl.merge([{ id: "c", title: "from-cloud" }], ["a"]);
  eq("merge: حذف a وإضافة c، وb كما هو", st.getState().items, [{ id: "b" }, { id: "c", title: "from-cloud" }]);
}

// 6) بلا حقول محلية: تمرير كامل
{
  const st = mkStore([{ id: "a", signature: SIG }]);
  const sl = listSlice<S>("planner_notes", st, "items");
  eq("بلا localOnly: get يعيد كل شيء", sl.get(), [{ id: "a", signature: SIG }]);
  sl.merge([{ id: "a", signature: undefined, t: 1 }], []);
  eq("بلا localOnly: السحابة تحلّ محل العنصر", st.getState().items, [{ id: "a", signature: undefined, t: 1 }]);
}

// 7) ثابت ساكن: كل حقل signature في الأنواع مغطّى في cloudSync
{
  const cloud = readFileSync("src/lib/sync/cloudSync.ts", "utf8");
  eq("clinic_consents تعلن signature محليًا", /listSlice\("clinic_consents"[^\n]*\["signature"\]\)/.test(cloud), true);
  const ext = readFileSync("src/types/extras.ts", "utf8");
  eq("signature معرَّف في extras.ts (الموافقات)", /signature\?:/.test(ext), true);
}

console.log(failed ? `\n${failed} فشل` : "\nكلها نجحت");
process.exit(failed ? 1 : 0);
