import { Redirect } from "expo-router";

/** مسار قديم: جدولة الدوامات صارت داخل «الدوامات وأماكن العمل» في التقويم */
export default function ShiftsBulkRedirect() {
  return <Redirect href={{ pathname: "/work-setup", params: { tab: "schedule" } } as never} />;
}
