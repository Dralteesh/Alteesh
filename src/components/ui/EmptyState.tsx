import { BEmpty } from "@/components/bento/kit";
import { B } from "@/design/bento";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import type { IconName } from "@/constants/shiftTypes";
import { useBento } from "@/hooks/ui/useBento";

export function EmptyState({
  icon = "file-tray-outline",
  title,
  hint,
  actionLabel,
  onAction,
  plain = false,
}: {
  icon?: IconName;
  title: string;
  hint?: string;
  /** زر إجراء اختياري يوجّه المستخدم للخطوة التالية */
  actionLabel?: string;
  onAction?: () => void;
  /** true: الأيقونة القديمة بدل الشخصية */
  plain?: boolean;
}) {
  return <BEmpty title={title} hint={hint} actionLabel={actionLabel} onAction={onAction} />;
}

export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const bento = useBento();
  return (
    <View className="flex-row items-center justify-between mt-5 mb-2">
      <Text w="bold" className="text-lg" style={bento ? { fontSize: 15, color: B.ink } : undefined}>
        {title}
      </Text>
      {action ? (
        <Text
          w="semi"
          accessibilityRole="button"
          className="text-hospital text-sm py-2 pl-3"
          style={bento ? { color: B.accent } : undefined}
          onPress={onAction}
        >
          {action}
        </Text>
      ) : null}
    </View>
  );
}
