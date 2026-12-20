import type { ViewStyle } from "react-native";
import { B, BS } from "@/design/bento";

/**
 * صفوف قائمة طويلة داخل FlatList بمظهر «بطاقة قائمة» واحدة (BListCard):
 * أول صف يأخذ الزاويتين العلويتين وآخر صف السفليتين، وبينهما خلفية متصلة.
 * (الكيت لا يوفّر بطاقة قائمة قابلة للتقطيع، فبُنيت محليًا.)
 */
export function cardRowStyle(index: number, count: number): ViewStyle {
  const first = index === 0;
  const last = index === count - 1;
  return {
    backgroundColor: B.light,
    paddingHorizontal: 14,
    paddingTop: first ? 6 : 0,
    paddingBottom: last ? 6 : 0,
    borderTopLeftRadius: first ? BS.r.tile : 0,
    borderTopRightRadius: first ? BS.r.tile : 0,
    borderBottomLeftRadius: last ? BS.r.tile : 0,
    borderBottomRightRadius: last ? BS.r.tile : 0,
  };
}
