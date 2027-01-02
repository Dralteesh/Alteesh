import { Image, type ImageStyle, type StyleProp } from "react-native";
import { BENTO_ICONS, type BentoIconName } from "@/components/bento/icons";
import { isDark } from "@/lib/theme/themeMode";

/** أيقونة ثلاثية الأبعاد من مجموعة bento (زخرفية: مخفية عن قارئ الشاشة) */
export function BIcon({ name, size = 40, style, backdrop }: { name: BentoIconName; size?: number; style?: StyleProp<ImageStyle>; backdrop?: boolean }) {
  // الأيقونات كحلية: خلفية بيضاء على البطاقات الداكنة والوضع الليلي
  const plate: ImageStyle | null = backdrop || isDark() ? { backgroundColor: "#FFFFFF", borderRadius: size * 0.26 } : null;
  return (
    <Image
      source={BENTO_ICONS[name]}
      style={[{ width: size, height: size }, plate, style]}
      resizeMode="contain"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
