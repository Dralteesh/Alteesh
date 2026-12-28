import { Redirect, useLocalSearchParams } from "expo-router";

/** مسار قديم: أماكن العمل صارت داخل «الدوامات وأماكن العمل» في التقويم (يحافظ على ?type= من نموذج الموعد) */
export default function WorkplacesRedirect() {
  const { type } = useLocalSearchParams<{ type?: string }>();
  return <Redirect href={{ pathname: "/work-setup", params: type ? { tab: "places", type } : { tab: "places" } } as never} />;
}
