import { Redirect } from "expo-router";

/**
 * واجهة «المنظّم» أُلغيت (docs/PLAN.md §5، قرار D2). أي رابط قديم يبدأ بـ /planner يُحوَّل للرئيسية.
 * بقية ملفات هذا المجلد لا تُعرض ولا يصل إليها أحد؛ تُحذف نهائيًا بـ `bash scripts/remove-planner.sh --yes` (بند A6).
 */
export default function PlannerRemoved_welcome() {
  return <Redirect href="/" />;
}
