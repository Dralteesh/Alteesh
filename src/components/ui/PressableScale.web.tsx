// ويندوز (ويب): Animated.View من reanimated لا يمرّر className على الويب فتظهر الأزرار بلا خلفية ولا حشوة.
// نسخة بـ View عادي تحافظ على className وتكتفي بتصغير بسيط عند الضغط.
import { useState, type ReactNode } from "react";
import { View, type AccessibilityActionEvent, type AccessibilityActionInfo, type StyleProp, type ViewStyle } from "react-native";
import { Pressable } from "@/components/ui/Press";
import { tap } from "@/lib/platform/haptics";

type Props = {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  containerClassName?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
  haptic?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "link" | "tab" | "none";
  accessibilityActions?: readonly AccessibilityActionInfo[];
  onAccessibilityAction?: (e: AccessibilityActionEvent) => void;
};

export function PressableScale({
  children,
  onPress,
  onLongPress,
  disabled,
  containerClassName,
  className,
  style,
  haptic,
  accessibilityLabel,
  accessibilityRole = "button",
  accessibilityActions,
  onAccessibilityAction,
}: Props) {
  const [down, setDown] = useState(false);
  return (
    <Pressable
      className={containerClassName}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      accessibilityState={{ disabled: !!disabled }}
      onPress={
        onPress && haptic
          ? () => {
              tap();
              onPress();
            }
          : onPress
      }
      onLongPress={onLongPress}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
    >
      <View className={className} style={[down ? { transform: [{ scale: 0.97 }] } : null, style]}>
        {children}
      </View>
    </Pressable>
  );
}
