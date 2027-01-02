import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Skull } from "@/components/brand/Skull";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/store/ui/useToast";
import { select } from "@/lib/platform/haptics";
import { UI, Clr } from "@/design/ui";

const ICON = { info: "information-circle", success: "checkmark-circle", warn: "alert-circle" } as const;
const TINT = { info: "#93C5FD", success: "#6EE7B7", warn: "#FCD34D" } as const;

/** يُوضع مرة واحدة في الجذر: يعرض الإشعار الحالي فوق الشريط السفلي */
export function ToastHost() {
  const t = useToast((s) => s.current);
  const hide = useToast((s) => s.hide);
  const insets = useSafeAreaInsets();
  if (!t) return null;
  return (
    <Animated.View
      key={t.id}
      entering={FadeInDown.duration(180)}
      exiting={FadeOut.duration(140)}
      pointerEvents="box-none"
      style={{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + 92, alignItems: "center", zIndex: 999 }}
    >
      <View
        accessibilityLiveRegion="polite"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          backgroundColor: Clr.navy,
          borderRadius: 18,
          paddingVertical: 10,
          paddingHorizontal: 14,
          maxWidth: 520,
          ...UI.shadow.lift,
        }}
      >
        {t.tone === "info" || !SHOW_MASCOTS ? (
          <Ionicons name={ICON[t.tone]} size={20} color={TINT[t.tone]} />
        ) : (
          <Skull mood={t.tone === "success" ? "success" : "worried"} size={34} />
        )}
        <Text className="text-white text-sm flex-shrink" numberOfLines={2}>
          {t.text}
        </Text>
        {t.action ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              select();
              const a = t.action;
              hide();
              a?.onPress();
            }}
            style={{ paddingHorizontal: 10, paddingVertical: 6 }}
          >
            <Text w="bold" className="text-sm" style={{ color: "#A5B4FC" }}>
              {t.action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}
