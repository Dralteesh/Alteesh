import { Redirect } from "expo-router";

/** «اليوم في العيادة» اندمج في تبويب «اليوم»: كل من يفتح الرابط القديم يصل إليه */
export default function TodayScreen() {
  return <Redirect href={{ pathname: "/clinic", params: { tab: "day", t: "today" } }} />;
}
