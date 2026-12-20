import { Alert, View } from "react-native";
import { SettingsLink } from "@/components/settings/SettingsLink";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { SectionHeader } from "@/components/ui/EmptyState";
import { FieldRow } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { usePlanner } from "@/store/usePlanner";
import { useSettings } from "@/store/useSettings";

const REMINDER_OPTIONS = [0, 15, 30, 60, 120];

/** إعدادات عامة للتقويم والدوام: الدخل الشهري، تذكير الأحداث الافتراضي، وحذف بيانات المخطّط */
export function WorkGeneral() {
  const defaultReminder = useSettings((s) => s.defaultReminder);
  const update = useSettings((s) => s.update);
  const resetPlanner = usePlanner((p) => p.resetAll);
  return (
    <View>
      <Card>
        <SettingsLink icon="cash-outline" title="دخلي الشهري" hint="الراتب والدوامات والمناوبات وصافي العيادة" href="/income" last />
      </Card>

      <SectionHeader title="التذكير" />
      <Card>
        <FieldRow label="تذكير افتراضي للأحداث الجديدة (دقائق قبل البدء)">
          <View className="flex-row flex-wrap gap-2">
            {REMINDER_OPTIONS.map((m) => (
              <Chip key={m} label={m === 0 ? "عند البدء" : `${m} د`} selected={defaultReminder === m} onPress={() => update({ defaultReminder: m })} />
            ))}
          </View>
        </FieldRow>
      </Card>

      <SectionHeader title="البيانات" />
      <Card>
        <Text className="text-sm text-muted mb-3">حذف كل الأحداث والمهام والملاحظات من هذا الجهاز نهائيًا.</Text>
        <Button
          label="حذف الأحداث والمهام والملاحظات"
          variant="danger"
          icon="trash-outline"
          onPress={() =>
            Alert.alert("حذف بيانات المخطّط", "سيتم حذف كل الأحداث والمهام والملاحظات نهائيًا.", [
              { text: "إلغاء", style: "cancel" },
              { text: "حذف", style: "destructive", onPress: resetPlanner },
            ])
          }
        />
      </Card>
    </View>
  );
}
