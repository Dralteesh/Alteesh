import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { clearPerf, usePerfEntries } from "@/lib/perf";
import { useClinic } from "@/store/useClinic";

/** قياس الأداء (للمطوّر): يظهر بعد ضغط مطوّل على عنوان «النسخة الاحتياطية». الأزمنة بالميلي ثانية */
export function PerfCard() {
  const entries = usePerfEntries();
  const patients = useClinic((s) => s.patients.length);
  return (
    <>
      <SectionHeader title="قياس الأداء (للمطوّر)" />
      <Card>
        <Text className="text-xs text-muted mb-2 leading-5">
          عدد المرضى الآن: {patients}. افتح الرئيسية وتبويب العيادة وقائمة المرضى واكتب في البحث ثم ارجع هنا. الأزمنة بالميلي ثانية (الأحدث أولًا).
        </Text>
        {entries.length ? (
          entries.map((e) => (
            <View key={e.id} className="flex-row justify-between py-1">
              <Text className="text-sm flex-1 pe-3">
                {e.label}
                {e.note ? ` (${e.note})` : ""}
              </Text>
              <Text w="semi" className="text-sm">
                {e.ms}
              </Text>
            </View>
          ))
        ) : (
          <Text className="text-sm text-muted">لا قياسات بعد.</Text>
        )}
        <View className="h-2" />
        <Button label="مسح القياسات" variant="soft" onPress={clearPerf} />
      </Card>
    </>
  );
}
