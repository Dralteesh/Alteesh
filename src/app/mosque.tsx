import { Redirect } from "expo-router";

/** تحويل مؤقت (E1): «مسجدي» صار قسمًا في إعدادات الصلاة */
export default function MosqueRedirect() {
  return <Redirect href="/prayer-settings?s=mosque" />;
}
