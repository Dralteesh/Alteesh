import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { B } from "@/design/bento";
import { useBento } from "@/hooks/useBento";

type Props = {
  title: string;
  /** سطر يبقى ظاهرًا وهو مطويّ (أهم ما في القسم) */
  summary?: string;
  defaultOpen?: boolean;
  children: ReactNode;
};

/** قسم يُطوى ويُفتح بلمسة: كل المحتوى موجود، لكنه لا يزاحم الأهم. الحالة محلية للجلسة فقط */
export function CollapsibleSection({ title, summary, defaultOpen = false, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const bento = useBento();
  return (
    <View className="mt-3">
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}، ${open ? "اضغط للطيّ" : "اضغط للفتح"}`}
        className="flex-row items-center justify-between bg-surface border border-line rounded-2xl px-4 py-3"
        style={bento ? { minHeight: 48, backgroundColor: B.light, borderColor: B.light, borderRadius: 24 } : { minHeight: 48 }}
      >
        <View className="flex-1 pe-3">
          <Text w="bold">{title}</Text>
          {!open && summary ? (
            <Text className="text-xs text-muted mt-0.5" numberOfLines={2}>
              {summary}
            </Text>
          ) : null}
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={Clr.soft} />
      </Pressable>
      {open ? <View className="mt-2">{children}</View> : null}
    </View>
  );
}
