import { cloneElement, isValidElement, type ReactNode } from "react";
import { View, type AccessibilityActionEvent } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { tap } from "@/lib/platform/haptics";

export type SwipeAction = { label: string; icon: keyof typeof Ionicons.glyphMap; color: string; onPress: () => void };

function ActionButton({ a, close }: { a: SwipeAction; close: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a.label}
      onPress={() => {
        tap();
        close();
        a.onPress();
      }}
      style={{ width: 84, backgroundColor: a.color, alignItems: "center", justifyContent: "center", borderRadius: 18, marginHorizontal: 6, gap: 4 }}
    >
      <Ionicons name={a.icon} size={22} color={Clr.white} />
      <Text w="semi" className="text-xs" style={{ color: Clr.white }}>
        {a.label}
      </Text>
    </Pressable>
  );
}

/**
 * صف يُسحب لإظهار إجراء سريع: `left` يظهر عند السحب لليمين، و`right` عند السحب لليسار.
 * الإجراءات أزرار قابلة للضغط أيضًا (لا يُنفَّذ شيء تلقائيًا بمجرد السحب).
 * قارئ الشاشة يصل للإجراءات نفسها دون سحب (إن كان العنصر الداخلي يمرّر خصائص الوصول مثل PressableScale).
 */
export function SwipeRow({ left, right, children }: { left?: SwipeAction; right?: SwipeAction; children: ReactNode }) {
  if (!left && !right) return <View>{children}</View>;
  const actions = [left, right].filter((a): a is SwipeAction => !!a);
  const content = isValidElement(children)
    ? cloneElement(children, {
        accessibilityActions: actions.map((a) => ({ name: a.label, label: a.label })),
        onAccessibilityAction: (e: AccessibilityActionEvent) => actions.find((a) => a.label === e.nativeEvent.actionName)?.onPress(),
      } as object)
    : children;
  return (
    <ReanimatedSwipeable
      friction={2}
      overshootLeft={false}
      overshootRight={false}
      renderLeftActions={left ? (_p, _t, sw) => <ActionButton a={left} close={() => sw.close()} /> : undefined}
      renderRightActions={right ? (_p, _t, sw) => <ActionButton a={right} close={() => sw.close()} /> : undefined}
    >
      {content}
    </ReanimatedSwipeable>
  );
}
