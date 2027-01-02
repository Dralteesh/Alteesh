import { Clr } from "@/design/ui";
import { Image, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { IconName } from "@/constants/shiftTypes";
import { useSettings } from "@/store/settings/useSettings";

/** شعار التطبيق الافتراضي (Dentist Planner) */
export const APP_LOGO = require("../../../assets/logo.png");
/** شعار العيادة الافتراضي (فك وأدوات) */
export const CLINIC_LOGO = require("../../../assets/clinic-logo.png");

/** شعار مربع: الصورة المخصّصة إن وُجدت وإلا أيقونة افتراضية */
export function Logo({
  uri,
  size = 40,
  icon = "medkit",
  bg = Clr.ink,
  app,
  clinic,
}: {
  uri?: string;
  size?: number;
  icon?: IconName;
  bg?: string;
  /** true: يستعمل شعار التطبيق الافتراضي إن لم يوجد uri */
  app?: boolean;
  /** true: يستعمل شعار العيادة الافتراضي إن لم يوجد uri */
  clinic?: boolean;
}) {
  const clinicLogo = useSettings((s) => s.clinicLogo);
  // شعار التطبيق الافتراضي يستبدله شعار عيادة المستخدم إن وُجد (لا شعار ثابت لعيادة بعينها)
  if (!uri && app && clinicLogo) uri = clinicLogo;
  const r = size * 0.28;
  if (!uri && clinic) {
    return <Image source={CLINIC_LOGO} style={{ width: size, height: size }} resizeMode="contain" />;
  }
  if (!uri && app) {
    return <Image source={APP_LOGO} style={{ width: size, height: size }} resizeMode="contain" />;
  }
  if (uri) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: r }} resizeMode="cover" />;
  }
  return (
    <View
      style={{ width: size, height: size, borderRadius: r, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}
    >
      <Ionicons name={icon} size={size * 0.52} color={Clr.white} />
    </View>
  );
}
