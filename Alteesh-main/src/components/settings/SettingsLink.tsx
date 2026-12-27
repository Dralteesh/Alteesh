import { View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";

type Props = { icon: keyof typeof Ionicons.glyphMap; title: string; hint: string; href: string; last?: boolean };

/** صف تنقّل داخل شاشات الإعدادات */
export function SettingsLink({ icon, title, hint, href, last }: Props) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(href as never)}
      className="flex-row items-center gap-3 py-3"
      style={{ borderBottomWidth: last ? 0 : 1, borderBottomColor: Clr.line }}
    >
      <View className="w-10 h-10 rounded-xl items-center justify-center" style={{ backgroundColor: Clr.tint("#E8F1F7") }}>
        <Ionicons name={icon} size={20} color={Clr.accent} />
      </View>
      <View className="flex-1">
        <Text w="semi">{title}</Text>
        <Text className="text-xs text-muted">{hint}</Text>
      </View>
      <Ionicons name="chevron-back" size={18} color={Clr.faint} />
    </Pressable>
  );
}
