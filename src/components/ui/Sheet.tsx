import { Pressable } from "@/components/ui/Press";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, View, useWindowDimensions } from "react-native";
import { Text } from "@/components/ui/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { B } from "@/design/bento";
import { useBento } from "@/hooks/ui/useBento";

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
};

/** نافذة سفلية منزلقة. على ويندوز بشاشة عريضة: درج جانبي بكامل الارتفاع */
export function Sheet({ visible, onClose, title, children }: Props) {
  // الوضع الأفقي: النافذة لا تتمدد بعرض الشاشة كلها، وارتفاعها أكبر لأن الشاشة قصيرة
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const insets = useSafeAreaInsets();
  const bento = useBento();
  const drawer = Platform.OS === "web" && width >= 900;
  return (
    <Modal visible={visible} transparent animationType={drawer ? "fade" : "slide"} onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, justifyContent: "flex-end", ...(drawer ? { flexDirection: "row" as const } : null) }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="إغلاق"
          style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(15,23,42,0.45)" }}
        />
        <View
          className="bg-surface rounded-t-3xl px-5 pt-3"
          style={{ ...(bento ? { backgroundColor: B.page, borderTopLeftRadius: 32, borderTopRightRadius: 32 } : null), paddingBottom: Math.max(insets.bottom, 16) + 8, maxHeight: landscape ? "96%" : "88%", width: "100%", maxWidth: 640, alignSelf: "center", ...(drawer ? { width: 480, height: "100%", maxHeight: "100%", alignSelf: "stretch", borderTopLeftRadius: 0, borderTopRightRadius: 0, paddingTop: 20 } : null) }}
        >
          {drawer ? null : <View className="self-center w-10 h-1.5 rounded-full bg-slate-300 mb-3" />}
          {title ? (
            <Text w="bold" accessibilityRole="header" className="text-xl mb-3" style={bento ? { color: B.ink } : undefined}>
              {title}
            </Text>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
