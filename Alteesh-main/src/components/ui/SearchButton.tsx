import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable } from "@/components/ui/Press";
import { Clr } from "@/design/ui";

/** زر البحث الشامل الظاهر في ترويسة الرئيسية (F4: لا يعتمد على السحب للأسفل وحده) */
export function SearchButton() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push("/search" as never)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="بحث"
      className="w-11 h-11 rounded-full bg-surface border border-line items-center justify-center"
    >
      <Ionicons name="search-outline" size={22} color={Clr.ink} />
    </Pressable>
  );
}
