import { View } from "react-native";
import { useRouter } from "expo-router";
import { Segmented } from "@/components/ui/Chip";
import { useRole } from "@/hooks/clinic/useRole";

/** D2: تبويبات المال. كل تبويب يبقى بمساره وحارسه، ويُخفى عمّن لا صلاحية له */
const TABS = [
  { value: "reports", label: "ملخص", href: "/clinic/reports", table: "clinic_payments" },
  { value: "profit", label: "الربح", href: "/clinic/profit", table: "@analytics" },
  { value: "insights", label: "إحصاءات", href: "/clinic/insights", table: "@analytics" },
  { value: "close", label: "إغلاق اليوم", href: "/clinic/daily-close", table: "clinic_payments" },
] as const;

export type ReportsTab = (typeof TABS)[number]["value"];

export function ReportsTabs({ active }: { active: ReportsTab }) {
  const router = useRouter();
  const { can } = useRole();
  const tabs = TABS.filter((t) => can(t.table));
  if (tabs.length < 2) return null;
  return (
    <View className="mb-3">
      <Segmented
        value={active}
        options={tabs.map((t) => ({ value: t.value, label: t.label }))}
        onChange={(v) => {
          const next = tabs.find((t) => t.value === v);
          if (next && v !== active) router.replace(next.href as never);
        }}
      />
    </View>
  );
}
