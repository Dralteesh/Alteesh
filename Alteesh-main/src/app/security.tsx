import { Redirect } from "expo-router";

/** مسار قديم: الأمان والنسخ الاحتياطي صارا داخل «الحساب والمزامنة» */
export default function SecurityRedirect() {
  return <Redirect href={"/account" as never} />;
}
