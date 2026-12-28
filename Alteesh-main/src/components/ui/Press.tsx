import { forwardRef } from "react";
import { Pressable as RNPressable, type PressableProps, type View } from "react-native";

/**
 * Pressable بإعدادات لمس أكثر تسامحًا (بديل عن Pressable في كل التطبيق):
 * - hitSlop افتراضي 8: منطقة ضغط أكبر من الشكل المرسوم (الأزرار الصغيرة كانت تحتاج عدة محاولات).
 * - pressRetentionOffset كبير: الضغطة لا تُلغى إن انزاح الإصبع قليلًا أثناء اللمس (ScrollView يلتقط أي انزياح صغير).
 * مرّر hitSlop/pressRetentionOffset صراحةً لتجاوز الافتراضي. استورده من "@/components/ui/Press".
 */
const SLOP = { top: 8, bottom: 8, left: 8, right: 8 };
const RETENTION = { top: 28, bottom: 28, left: 28, right: 28 };

export const Pressable = forwardRef<View, PressableProps & { className?: string }>(function Pressable(props, ref) {
  // أي عنصر قابل للضغط يُعرَّف لقارئ الشاشة كزر ما لم يُحدَّد دور آخر
  return <RNPressable ref={ref} hitSlop={SLOP} pressRetentionOffset={RETENTION} accessibilityRole={props.onPress ? "button" : undefined} {...props} />;
});
