import { useRouter } from "expo-router";
import { Pressable } from "react-native";
import { Text } from "@/components/ui/Text";
import { useRole } from "@/hooks/clinic/useRole";
import { useClinic } from "@/store/clinic/useClinic";
import { useDevice } from "@/store/settings/useDevice";

const EVERY_DAYS = 7;

/** تنبيه ظاهر في الرئيسية حين تتأخر النسخة الاحتياطية (لا يعتمد على الإشعارات، فيعمل على الآيفون أيضًا) */
export function BackupReminderCard() {
  const router = useRouter();
  const { can } = useRole();
  const hasData = useClinic((s) => s.patients.length > 0);
  const last = useDevice((s) => s.lastBackupAt);
  const days = last ? Math.floor((Date.now() - last) / 86_400_000) : null;
  // النسخة فيها المال، فالتنبيه لمن يرى المالية
  if (!hasData || !can("clinic_payments") || (days !== null && days <= EVERY_DAYS)) return null;
  return (
    <Pressable onPress={() => router.push("/security" as never)} accessibilityRole="button" style={{ backgroundColor: "#8A4B00", borderRadius: 18, padding: 14, marginBottom: 10 }}>
      <Text style={{ color: "#fff", textAlign: "center" }}>{days === null ? "لا توجد نسخة احتياطية من هذا الجهاز. اضغط لأخذها الآن." : `آخر نسخة احتياطية قبل ${days} يومًا. اضغط لأخذ نسخة.`}</Text>
    </Pressable>
  );
}
