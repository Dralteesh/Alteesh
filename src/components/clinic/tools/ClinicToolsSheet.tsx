import { useMemo } from "react";
import { type Tool } from "@/components/ui/ToolsSheet";
import { ToolsSheetBento } from "@/components/bento/screens/ToolsSheetBento";
import { useRole } from "@/hooks/clinic/useRole";
import { PATH_TABLE } from "@/lib/account/permissions";
import { useSettings } from "@/store/settings/useSettings";

const G_DAY = "كل يوم";
const G_MONEY = "المال والحسابات";
const G_STUFF = "المواد والمخبر";
const G_SETUP = "الإعدادات";

export const CLINIC_TOOLS: Tool[] = [
  { id: "today", label: "اليوم في العيادة", icon: "today", path: "/clinic/today", group: G_DAY },
  { id: "followups", label: "المتابعة الدورية والاستدعاء", icon: "logo-whatsapp", path: "/clinic/followups", group: G_DAY },
  { id: "waitlist", label: "يحتاجون موعدًا", icon: "hourglass", path: "/clinic/waitlist", group: G_DAY },
  { id: "search", label: "بحث شامل", icon: "search", path: "/clinic/search", group: G_DAY },
  { id: "dailyclose", label: "الإغلاق اليومي", icon: "checkmark-done", path: "/clinic/daily-close", group: G_DAY },
  { id: "expenses", label: "المصاريف", icon: "wallet", path: "/clinic/expenses", group: G_MONEY },
  { id: "installments", label: "الأقساط", icon: "calendar", path: "/clinic/installments", group: G_MONEY },
  { id: "invoices", label: "الفواتير", icon: "receipt", path: "/clinic/invoices", group: G_MONEY },
  { id: "profit", label: "الربح الشهري", icon: "trending-up", path: "/clinic/profit", group: G_MONEY },
  { id: "reports", label: "التقارير والإغلاق", icon: "stats-chart", path: "/clinic/reports", group: G_MONEY },
  { id: "insights", label: "إحصاءات", icon: "pie-chart", path: "/clinic/insights", group: G_MONEY },
  { id: "inventory", label: "المخزون", icon: "cube", path: "/clinic/inventory", group: G_STUFF },
  { id: "prices", label: "قائمة الأسعار", icon: "pricetags", path: "/clinic/prices", group: G_STUFF },
  { id: "drugs", label: "دليل الأدوية", icon: "medkit", path: "/clinic/drugs", group: G_STUFF },
  { id: "sterilization", label: "سجل التعقيم", icon: "flask", path: "/clinic/sterilization", group: G_STUFF },
  { id: "lab", label: "المخبر", icon: "construct-outline", path: "/clinic/lab", group: G_STUFF },
  { id: "diagcatalog", label: "كتالوج التشخيصات", icon: "options", path: "/clinic/diagnosis-catalog", group: G_SETUP },
  { id: "watemplates", label: "قوالب رسائل واتساب", icon: "logo-whatsapp", path: "/wa-templates", group: G_SETUP },
  { id: "templates", label: "قوالب الجلسات والوصفات", icon: "bookmark", path: "/clinic/templates", group: G_SETUP },
  { id: "procedures", label: "تعديل الإجراءات", icon: "construct", path: "/clinic/procedures", group: G_SETUP },
  { id: "guide", label: "دليل الميزات", icon: "book", path: "/guide", group: G_SETUP },
  { id: "clinicsettings", label: "إعدادات العيادة", icon: "settings", path: "/clinic/settings", group: G_SETUP },
];
const DEFAULT_IDS = CLINIC_TOOLS.map((t) => t.id);

/** شاشات لا تأخذ بطاقة في الدرج: الربح والإحصاءات والإغلاق تبويبات داخل «التقارير»، و«اليوم» تبويب في العيادة */
const IN_REPORTS = ["profit", "insights", "dailyclose"];
const NOT_IN_DRAWER = new Set(["today", ...IN_REPORTS]);

/** ترتيب محفوظ قديم: من كان عنده أحد التبويبات المدموجة تبقى له بطاقة «التقارير» */
const mergeSaved = (saved: string[] | null) =>
  Array.isArray(saved) ? [...new Set(saved.map((i) => (IN_REPORTS.includes(i) ? "reports" : i)))] : null;

/** الأدوات المسموحة لدور المستخدم في العيادة النشطة */
export function useAllowedTools(): Tool[] {
  const { can } = useRole();
  return useMemo(() => {
    // من يرى الربح دون الدفعات (صلاحية مخصّصة): بطاقة «التقارير» تفتح له تبويب الربح
    const list = CLINIC_TOOLS.map((t) => (t.id === "reports" && !can("clinic_payments") ? { ...t, path: "/clinic/profit" } : t));
    return list.filter((t) => !NOT_IN_DRAWER.has(t.id) && (!PATH_TABLE[t.path] || can(PATH_TABLE[t.path])));
  }, [can]);
}

/** أدوات العيادة المحفوظة بترتيب المستخدم (للصف الأفقي في الرئيسية) */
export function useClinicToolList(): Tool[] {
  const saved = mergeSaved(useSettings((s) => s.clinicTools));
  const allowed = useAllowedTools();
  return useMemo(() => {
    const known = new Set(allowed.map((t) => t.id));
    // الافتراضي أيضًا يضم أدوات خارج المسموح (مثل «اليوم»): دون الفلترة يظهر عنصر فارغ وتتوقف الرئيسية
    const base = (saved ?? DEFAULT_IDS).filter((i) => known.has(i));
    return [...new Set(base)].map((id) => allowed.find((t) => t.id === id)!);
  }, [saved?.join(), allowed]);
}

/** أدوات العيادة (ضغط مطوّل على تبويب العيادة): قابلة للإضافة والإزالة والترتيب */
export function ClinicToolsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const saved = mergeSaved(useSettings((s) => s.clinicTools));
  const update = useSettings((s) => s.update);
  const allowed = useAllowedTools();
  return <ToolsSheetBento visible={visible} onClose={onClose} tools={allowed} defaultIds={DEFAULT_IDS} saved={saved} onSave={(ids) => update({ clinicTools: ids })} />;
}
