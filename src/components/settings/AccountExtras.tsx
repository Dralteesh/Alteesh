import { Alert } from "react-native";
import { QuickLoginRow } from "@/components/auth/QuickLoginRow";
import { SecurityContent } from "@/components/settings/SecurityContent";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { useSettings } from "@/store/settings/useSettings";

/**
 * ما يرافق الحساب والمزامنة في الشاشة نفسها: الأمان والنسخ الاحتياطي (قفل التطبيق، تصدير واستعادة)
 * واستعادة الإعدادات الافتراضية. دُمجت هنا بعد إلغاء صفحة الإعدادات العامة.
 */
export function AccountExtras() {
  const reset = useSettings((s) => s.reset);
  return (
    <>
      <SecurityContent />
      <QuickLoginRow />
      <SectionHeader title="إعدادات التطبيق" />
      <Card>
        <Text className="text-sm text-muted mb-3">يعيد كل إعدادات التطبيق لقيمها الأولى (لا يحذف أحداثك ولا بيانات العيادة).</Text>
        <Button
          label="استعادة الإعدادات الافتراضية"
          variant="soft"
          icon="refresh"
          onPress={() =>
            Alert.alert("استعادة الإعدادات", "ستعود كل الإعدادات لقيمها الأولى.", [
              { text: "إلغاء", style: "cancel" },
              { text: "استعادة", style: "destructive", onPress: reset },
            ])
          }
        />
      </Card>
    </>
  );
}
