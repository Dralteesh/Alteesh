import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable } from "@/components/ui/Press";
import { Clr } from "@/design/ui";

/** زر الإعدادات الظاهر في ترويسة الرئيسية والحساب */
export function SettingsButton() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push("/settings" as never)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="الإعدادات"
      className="w-11 h-11 rounded-full bg-surface border border-line items-center justify-center"
    >
      <Ionicons name="settings-outline" size={22} color={Clr.ink} />
    </Pressable>
  );
}
