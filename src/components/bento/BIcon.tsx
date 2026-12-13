import { Image, type ImageStyle, type StyleProp } from "react-native";
import { BENTO_ICONS, type BentoIconName } from "@/components/bento/icons";

/** أيقونة ثلاثية الأبعاد من مجموعة bento (زخرفية: مخفية عن قارئ الشاشة) */
export function BIcon({ name, size = 40, style }: { name: BentoIconName; size?: number; style?: StyleProp<ImageStyle> }) {
  return (
    <Image
      source={BENTO_ICONS[name]}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
