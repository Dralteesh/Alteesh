import { Clr } from "@/design/ui";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { select } from "@/lib/platform/haptics";
import { useDensity } from "@/hooks/ui/useDensity";

/** قسم قابل للطي لتقصير النماذج الطويلة؛ `badge` يلخّص المحتوى وهو مطويّ، و`invalid` يبرز الناقص */
export function Section({
  title,
  badge,
  defaultOpen = true,
  invalid,
  children,
}: {
  title: string;
  badge?: string;
  defaultOpen?: boolean;
  invalid?: boolean;
  children: ReactNode;
}) {
  const dn = useDensity();
  const [open, setOpen] = useState(defaultOpen || !!invalid);
  const shown = open || !!invalid;
  return (
    <View
      className="bg-surface rounded-2xl overflow-hidden"
      style={{ marginBottom: dn.sectionGap, borderWidth: invalid ? 2 : 1, borderColor: invalid ? Clr.bad : Clr.line }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: shown }}
        onPress={() => {
          select();
          setOpen((o) => !o);
        }}
        className="flex-row items-center gap-2"
        style={{ paddingHorizontal: dn.sectionPadX, paddingVertical: dn.sectionPadY, minHeight: dn.compact ? 44 : undefined }}
      >
        <Text w="bold" className="flex-1 text-base">
          {title}
        </Text>
        {!shown && badge ? (
          <Text className="text-xs text-muted" numberOfLines={1} style={{ maxWidth: 160 }}>
            {badge}
          </Text>
        ) : null}
        <Ionicons name={shown ? "chevron-up" : "chevron-down"} size={18} color={Clr.mute} />
      </Pressable>
      {shown ? <View style={{ paddingHorizontal: dn.sectionPadX, paddingBottom: dn.sectionPadY }}>{children}</View> : null}
    </View>
  );
}
