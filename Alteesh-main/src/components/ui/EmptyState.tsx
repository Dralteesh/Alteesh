import { Clr } from "@/design/ui";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import type { IconName } from "@/constants/shiftTypes";
import { Button } from "@/components/ui/Button";
import { Character } from "@/components/brand/Character";
import { SHOW_MASCOTS } from "@/components/brand/mascotFlag";
import { BIcon } from "@/components/bento/BIcon";
import { B, BS } from "@/design/bento";
import { useBento } from "@/hooks/useBento";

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
  const bento = useBento();
  if (bento) {
    return (
      <View style={{ alignItems: "center", paddingVertical: 24, paddingHorizontal: 16, gap: 6, backgroundColor: B.light, borderRadius: BS.r.tile }}>
        <BIcon name="tooth" size={BS.icon.lg} />
        <Text w="bold" style={{ fontSize: 15, color: B.ink, textAlign: "center" }}>
          {title}
        </Text>
        {hint ? <Text style={{ fontSize: 13, color: B.muted, textAlign: "center" }}>{hint}</Text> : null}
        {actionLabel && onAction ? (
          <View style={{ marginTop: 8 }}>
            <Button label={actionLabel} onPress={onAction} small />
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <View className="items-center py-8 px-6 gap-2">
      {plain || !SHOW_MASCOTS ? (
        <View className="w-14 h-14 rounded-full bg-slate-100 items-center justify-center">
          <Ionicons name={icon} size={26} color={Clr.faint} />
        </View>
      ) : (
        <Character width={52} />
      )}
      <Text w="semi" className="text-slate-600 text-center">
        {title}
      </Text>
      {hint ? <Text className="text-muted text-sm text-center">{hint}</Text> : null}
      {actionLabel && onAction ? (
        <View className="mt-3">
          <Button label={actionLabel} onPress={onAction} small />
        </View>
      ) : null}
    </View>
  );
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
