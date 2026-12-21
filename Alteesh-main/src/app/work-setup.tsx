import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ShiftsBulkContent } from "@/components/work/ShiftsBulkContent";
import { WorkGeneral } from "@/components/work/WorkGeneral";
import { WorkplacesContent } from "@/components/work/WorkplacesContent";
import { Segmented } from "@/components/ui/Chip";
import { Screen } from "@/components/ui/Screen";

type Tab = "schedule" | "places" | "general";

/**
 * الدوامات وأماكن العمل: جدولة الشهر + أنواع الدوام والأماكن + إعدادات عامة (الدخل والتذكير).
 * تُفتح من شاشة التقويم؛ `?tab=places&type=...` يفتح الأماكن وعلى نوع محدد.
 */
export default function WorkSetupScreen() {
  const { tab: t } = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(t === "places" || t === "general" ? t : "schedule");
  return (
    <Screen title="الدوامات وأماكن العمل" subtitle="الجدولة، الأنواع والأماكن، الدخل" back>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "schedule", label: "جدولة الشهر" },
          { value: "places", label: "أماكن العمل" },
          { value: "general", label: "عام" },
        ]}
      />
      <View className="h-3" />
      {tab === "schedule" ? <ShiftsBulkContent /> : tab === "places" ? <WorkplacesContent /> : <WorkGeneral />}
    </Screen>
  );
}
