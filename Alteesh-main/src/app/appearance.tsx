import { Redirect } from "expo-router";

/** مسار قديم: المظهر والشعارات صارت ضمن تخصيص الرئيسية (ضغط مطوّل في فراغ الرئيسية) وإعدادات العيادة */
export default function AppearanceRedirect() {
  return <Redirect href={"/?customize=1" as never} />;
}
