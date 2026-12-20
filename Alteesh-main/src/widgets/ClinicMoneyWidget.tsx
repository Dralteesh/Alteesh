import { FlexWidget, TextWidget } from "react-native-android-widget";
import { DEFAULT_SIZE, fitText, type WSize } from "@/widgets/fit";
import type { ClinicMoneyWidgetData } from "@/widgets/widgetData";

const PAD = 16;

/** مقبوض اليوم وذمم المرضى. عند قفل التطبيق تُحجب الأرقام لأن الودجت يظهر بلا قفل */
export function ClinicMoneyWidget({ data, size = DEFAULT_SIZE }: { data: ClinicMoneyWidgetData; size?: WSize }) {
  const room = size.w - PAD * 2;
  const a = fitText(data.collected, room, 24, 14);
  const b = fitText(data.debt, room, 17, 11);
  const sub = fitText(data.debtors, room, 11, 9);
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: "doctorplanner:///clinic/daily-close" }}
      style={{ height: "match_parent", width: "match_parent", flexDirection: "column", justifyContent: "space-between", borderRadius: 28, padding: PAD, backgroundGradient: { from: "#16A34A", to: "#0E6FA5", orientation: "TOP_BOTTOM" } }}
    >
      <TextWidget text="مقبوض اليوم" maxLines={1} style={{ fontSize: 12, fontWeight: "600", color: "#FFFFFFCC" }} />
      <TextWidget text={a.text} maxLines={1} truncate="END" style={{ fontSize: a.size, fontWeight: "700", color: "#FFFFFF" }} />
      <FlexWidget style={{ flexDirection: "column" }}>
        <TextWidget text={`ذمم: ${b.text}`} maxLines={1} truncate="END" style={{ fontSize: b.size, fontWeight: "700", color: "#FFFFFF" }} />
        <TextWidget text={sub.text} maxLines={1} truncate="END" style={{ fontSize: sub.size, color: "#FFFFFFCC" }} />
      </FlexWidget>
    </FlexWidget>
  );
}
