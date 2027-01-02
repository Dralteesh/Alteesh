import type { ComponentType, ReactNode } from "react";
import { Platform, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { Pressable } from "@/components/ui/Press";
import { Clr } from "@/design/ui";
import { DRAWER_WIDTH, drawerMode } from "@/lib/desktop/drawerRoutes";

/**
 * ويندوز بنافذة عريضة: يضع النموذج في درج جانبي فوق الشاشة السابقة (التي تبقى ظاهرة ومعتمة).
 * الضغط على الخلفية يغلقه. غير ذلك (هاتف/نافذة ضيقة): يمرّر المحتوى كما هو.
 * يحتاج أن يكون مسار النموذج مسجَّلًا بـ`transparentModal` في `_layout.tsx` (انظر `DRAWER_SCREENS`).
 * لا نضع aria-modal عمدًا: Esc يرجع للخلف (`builtinKey`) فيُغلق الدرج.
 */
export function DrawerFrame({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  if (!drawerMode(Platform.OS, width)) return <>{children}</>;
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/clinic" as never);
  };
  return (
    // في RTL يكون flex-end هو اليسار، أي الجهة المقابلة للشريط الجانبي
    <View style={{ flex: 1, flexDirection: "row", justifyContent: "flex-end" }}>
      <Pressable
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel="إغلاق"
        style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(15,23,42,0.35)" }}
      />
      <View
        style={{
          width: DRAWER_WIDTH,
          maxWidth: "100%",
          height: "100%",
          backgroundColor: Clr.page,
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 0 },
        }}
      >
        {children}
      </View>
    </View>
  );
}

/** يلفّ شاشة نموذج بالدرج. يُستعمل خارج `withAccess` فيشمل شاشة «غير متاح» أيضًا */
export function withDrawer<P extends object>(Comp: ComponentType<P>) {
  function Drawered(props: P) {
    return (
      <DrawerFrame>
        <Comp {...props} />
      </DrawerFrame>
    );
  }
  Drawered.displayName = `withDrawer(${Comp.displayName || Comp.name || "Screen"})`;
  return Drawered;
}
