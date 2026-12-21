import { Redirect } from "expo-router";

/** تحويل مؤقت (F7): «شكل التطبيق» صار قسم «الشكل والكثافة» في صفحة المظهر */
export default function UiPrefsRedirect() {
  return <Redirect href="/appearance?s=look" />;
}
