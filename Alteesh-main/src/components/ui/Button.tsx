import { Clr } from "@/design/ui";
import { ActivityIndicator, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { TYPE_META, type IconName } from "@/constants/shiftTypes";
import type { ShiftType } from "@/types";
import { useTheme } from "@/hooks/useTheme";
import { B, BS } from "@/design/bento";
import { useBento } from "@/hooks/useBento";
import { useDensity } from "@/hooks/useDensity";

type Props = {
  label: string;
  onPress?: () => void;
  variant?: "solid" | "soft" | "outline" | "danger" | "ghost";
  /** يلوّن الزر بلون النوع */
  type?: ShiftType;
  icon?: IconName;
  disabled?: boolean;
  small?: boolean;
  /** زر كبير للاستعمال بالقفازات (وضع الكرسي): ارتفاع 64 وخط أكبر */
  large?: boolean;
  /** يعرض مؤشر تحميل ويمنع الضغط المتكرر */
  loading?: boolean;
  className?: string;
};

export function Button({
  label,
  onPress,
  variant = "solid",
  type,
  icon,
  disabled,
  small,
  large,
  loading,
  className = "",
}: Props) {
  useTheme();
  const bento = useBento();
  const dn = useDensity();
  const meta = type ? TYPE_META[type] : null;

  if (bento) {
    const c =
      variant === "soft" ? { bg: B.blue2, fg: B.ink, border: undefined }
      : variant === "outline" ? { bg: "transparent", fg: B.ink, border: B.line }
      : variant === "danger" ? { bg: B.badBg, fg: B.badInk, border: undefined }
      : variant === "ghost" ? { bg: "transparent", fg: B.ink, border: undefined }
      : { bg: B.navy, fg: B.onNavy, border: undefined };
    return (
      <PressableScale
        onPress={onPress}
        disabled={disabled || loading}
        haptic
        accessibilityLabel={label}
        style={{
          minHeight: large ? 64 : small ? BS.touch : dn.btnMin,
          minWidth: BS.touch,
          paddingHorizontal: 12,
          borderRadius: BS.r.ctl,
          backgroundColor: c.bg,
          borderWidth: c.border ? 1 : 0,
          borderColor: c.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          opacity: disabled ? 0.4 : loading ? 0.8 : 1,
        }}
      >
        {loading ? <ActivityIndicator size="small" color={c.fg} /> : icon ? <Ionicons name={icon} size={large ? 24 : small ? 16 : 18} color={c.fg} /> : null}
        <Text w="semi" style={{ fontSize: large ? 18 : small ? 13 : 14, color: c.fg }}>
          {label}
        </Text>
      </PressableScale>
    );
  }

  let bg = "bg-ink";
  let text = "text-white";
  let iconColor = Clr.white;
  let border = "border border-transparent";

  if (variant === "solid" && meta) {
    bg = meta.cls.bg;
    text = meta.cls.onSolid;
    iconColor = meta.onSolid;
  } else if (variant === "soft") {
    bg = meta ? meta.cls.soft : "bg-slate-100";
    text = meta ? meta.cls.text : "text-ink";
    iconColor = meta ? meta.inkHex : Clr.ink;
  } else if (variant === "outline") {
    bg = "bg-surface";
    text = meta ? meta.cls.text : "text-ink";
    border = meta ? `border ${meta.cls.border}` : "border border-line";
    iconColor = meta ? meta.inkHex : Clr.ink;
  } else if (variant === "danger") {
    bg = "bg-red-50";
    text = "text-danger";
    iconColor = Clr.bad;
  } else if (variant === "ghost") {
    bg = "bg-transparent";
    text = "text-ink";
    iconColor = Clr.ink;
  }

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      haptic
      accessibilityLabel={label}
      style={{ minHeight: large ? 64 : small ? 44 : dn.btnMin }}
      className={`flex-row items-center justify-center gap-2 rounded-xl ${bg} ${border} ${
        small ? "px-3 py-2" : dn.compact ? "px-4 py-2" : "px-4 py-3"
      } ${disabled ? "opacity-40" : loading ? "opacity-80" : ""} ${className}`}
    >
      {loading ? (
        <ActivityIndicator size="small" color={iconColor} />
      ) : icon ? (
        <Ionicons name={icon} size={large ? 24 : small ? 16 : 18} color={iconColor} />
      ) : null}
      <Text w="semi" className={`${text} ${large ? "text-lg" : small ? "text-sm" : "text-base"}`}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** زر دائري صغير بأيقونة فقط */
/** أوصاف افتراضية لأشهر الأيقونات حتى لا يبقى زر أيقونة بلا اسم لقارئ الشاشة */
const ICON_LABELS: Record<string, string> = {
  add: "إضافة", "add-circle": "إضافة", "add-circle-outline": "إضافة", close: "إغلاق", "close-circle": "إغلاق",
  search: "بحث", "search-outline": "بحث", "trash-outline": "حذف", trash: "حذف", "create-outline": "تعديل",
  pencil: "تعديل", "settings-outline": "الإعدادات", settings: "الإعدادات", share: "مشاركة", "share-outline": "مشاركة",
  "share-social-outline": "مشاركة", "chevron-back": "السابق", "chevron-forward": "التالي", "arrow-back": "رجوع",
  "arrow-forward": "التالي", checkmark: "تأكيد", "ellipsis-horizontal": "المزيد", "ellipsis-vertical": "المزيد",
  "notifications-outline": "التنبيهات", "calendar-outline": "التقويم", "document-text-outline": "مستند",
  "download-outline": "تنزيل", "print-outline": "طباعة", "call-outline": "اتصال", "refresh": "تحديث",
};

export function IconButton({
  icon,
  onPress,
  color = Clr.ink,
  className = "",
  label,
}: {
  icon: IconName;
  onPress?: () => void;
  color?: string;
  className?: string;
  /** وصف لقارئ الشاشة (مهم لأزرار الأيقونات) */
  label?: string;
}) {
  const bento = useBento();
  if (bento) {
    return (
      <PressableScale
        onPress={onPress}
        haptic
        accessibilityLabel={label ?? ICON_LABELS[icon as string]}
        style={{ width: BS.touch, height: BS.touch, borderRadius: BS.r.ctl + 2, backgroundColor: B.light, alignItems: "center", justifyContent: "center" }}
      >
        <View>
          <Ionicons name={icon} size={20} color={B.ink} />
        </View>
      </PressableScale>
    );
  }
  return (
    <PressableScale
      onPress={onPress}
      haptic
      accessibilityLabel={label ?? ICON_LABELS[icon as string]}
      className={`w-11 h-11 rounded-full bg-surface border border-line items-center justify-center ${className}`}
    >
      <View>
        <Ionicons name={icon} size={20} color={color} />
      </View>
    </PressableScale>
  );
}
