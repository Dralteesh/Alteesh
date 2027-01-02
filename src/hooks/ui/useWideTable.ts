// هل تُعرض القوائم كجداول؟ ويب فقط وبعرض نافذة كافٍ (نفس عتبة الأدراج). الهاتف على حاله.
import { Platform, useWindowDimensions } from "react-native";
import { drawerMode } from "@/lib/desktop/drawerRoutes";

export function useWideTable(): boolean {
  const { width } = useWindowDimensions();
  return drawerMode(Platform.OS, width);
}
