import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { TYPE_META, type IconName } from "@/constants/shiftTypes";
import { useActiveTypes } from "@/hooks/schedule/useActiveTypes";
import type { ShiftType } from "@/types";
import { useTheme } from "@/hooks/ui/useTheme";
import { B, BS } from "@/design/bento";
import { useBento } from "@/hooks/ui/useBento";

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** لون التحديد (hex)، الافتراضي أسود فحمي */
  color?: string;
  textColor?: string;
};

export function Chip({ label, selected, onPress, icon, color = Clr.ink, textColor = Clr.white }: ChipProps) {
  const bento = useBento();
  if (bento) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityState={{ selected: !!selected }}
        style={{ minHeight: BS.touch - 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: BS.r.pill, backgroundColor: selected ? B.navy : B.light, flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center" }}
      >
        {icon ? <Ionicons name={icon} size={14} color={selected ? B.onNavy : B.ink} /> : null}
        <Text w="semi" style={{ fontSize: 13, color: selected ? B.onNavy : B.ink }}>
          {label}
        </Text>
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-1.5 rounded-full px-3.5 py-2 border"
      style={{
        backgroundColor: selected ? color : Clr.surface,
        borderColor: selected ? color : Clr.line,
        minHeight: 40,
      }}
    >
      {icon ? <Ionicons name={icon} size={14} color={selected ? textColor : Clr.soft} /> : null}
      <Text w="semi" className="text-sm" style={{ color: selected ? textColor : Clr.soft }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** شارة صغيرة بلون النوع */
export function TypeBadge({ type, short }: { type: ShiftType; short?: boolean }) {
  useTheme();
  const m = TYPE_META[type];
  return (
    <View
      className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
      style={{ backgroundColor: m.soft }}
    >
      <Ionicons name={m.icon} size={12} color={m.inkHex} />
      <Text w="semi" className="text-xs" style={{ color: m.inkHex }}>
        {short ? m.short : m.label}
      </Text>
    </View>
  );
}

/** اختيار نوع من الأنواع الأربعة */
export function TypeSelector({
  value,
  onChange,
  allowNone,
}: {
  value?: ShiftType;
  onChange: (t: ShiftType | undefined) => void;
  /** يسمح بإلغاء الاختيار بالضغط ثانيةً */
  allowNone?: boolean;
}) {
  useTheme();
  const types = useActiveTypes();
  return (
    <View className="flex-row flex-wrap gap-2">
      {types.map((t) => {
        const m = TYPE_META[t];
        return (
          <Chip
            key={t}
            label={m.label}
            icon={m.icon}
            selected={value === t}
            color={m.hex}
            textColor={m.onSolid}
            onPress={() => onChange(allowNone && value === t ? undefined : t)}
          />
        );
      })}
    </View>
  );
}

/** تبويبات أقراص: الفعّال أسود والباقي أبيض بإطار (من تصميم Today / Calendar) */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const bento = useBento();
  if (bento) {
    return (
      <View style={{ flexDirection: "row", gap: 6 }}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityState={{ selected: active }}
              style={{ flex: 1, minHeight: BS.touch, alignItems: "center", justifyContent: "center", borderRadius: BS.r.pill, backgroundColor: active ? B.navy : B.light }}
            >
              <Text w={active ? "bold" : "semi"} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 13, color: active ? B.onNavy : B.ink }}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View className="flex-row gap-2">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            className="flex-1 items-center justify-center rounded-full py-2.5 border"
            style={{ backgroundColor: active ? Clr.navy : Clr.surface, borderColor: active ? Clr.ink : Clr.line, minHeight: 44 }}
          >
            <Text w={active ? "bold" : "semi"} style={{ color: active ? Clr.white : Clr.soft }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
