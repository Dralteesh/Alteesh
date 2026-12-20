import { ClrLight as Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { ActivityIndicator, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Glass } from "@/components/ui/Glass";
import { Text } from "@/components/ui/Text";
import { DS } from "@/design/tokens";

export const W = Clr.white;

/** خلية إحصاء صغيرة (أيقونة + قيمة + عنوان) */
export const stat = (icon: string, value: string, label: string) => (
  <View style={{ flex: 1, alignItems: "center", gap: 4 }}>
    <Ionicons name={icon as never} size={20} color={W} style={{ opacity: 0.85 }} />
    <Text w="bold" style={{ fontSize: 15, color: W }}>
      {value}
    </Text>
    <Text style={{ fontSize: 11, color: W, opacity: 0.7 }}>{label}</Text>
  </View>
);

/** بلاطة معلومة داخل زجاج */
export const tile = (icon: string, label: string, value: string) => (
  <Glass style={{ width: "48.5%", padding: 14, gap: 4 }} radius={22}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Ionicons name={icon as never} size={16} color={W} style={{ opacity: 0.7 }} />
      <Text style={{ fontSize: 12, color: W, opacity: 0.65 }}>{label}</Text>
    </View>
    <Text w="bold" style={{ fontSize: 19, color: W }}>
      {value}
    </Text>
  </Glass>
);

/** زر دائري للترويسة */
export const roundBtn = (icon: string, label: string, on: () => void, busy = false) => (
  <Pressable onPress={on} accessibilityLabel={label} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: DS.glassStrong, alignItems: "center", justifyContent: "center" }}>
    {busy ? <ActivityIndicator size="small" color={W} /> : <Ionicons name={icon as never} size={20} color={W} />}
  </Pressable>
);
