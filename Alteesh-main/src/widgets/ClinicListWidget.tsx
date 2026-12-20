import { FlexWidget, TextWidget } from "react-native-android-widget";
import { DEFAULT_SIZE, fitText, type WSize } from "@/widgets/fit";
import type { ClinicListWidgetData } from "@/widgets/widgetData";

const PAD = 14;
const ROW_H = 32;
const DOT = { scheduled: "#6366F1", arrived: "#F59E0B", done: "#16A34A", no_show: "#DC2626" } as Record<string, string>;
const URI = "doctorplanner:///clinic/today";

/** قائمة مواعيد (اليوم أو الغد): وقت • مريض • نقطة حالة. النقر يفتح شاشة «اليوم في العيادة» */
export function ClinicListWidget({ data, size = DEFAULT_SIZE }: { data: ClinicListWidgetData; size?: WSize }) {
  const room = size.w - PAD * 2;
  const title = fitText(data.title, room * 0.6, 15, 11);
  const count = fitText(data.subtitle, room * 0.38, 12, 9);
  const rows = Math.max(1, Math.floor((size.h - PAD * 2 - 28) / ROW_H));
  const shown = data.rows.slice(0, rows);
  const more = data.total - shown.length;

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: URI }}
      style={{ height: "match_parent", width: "match_parent", flexDirection: "column", backgroundColor: "#FFFFFF", borderRadius: 28, padding: PAD }}
    >
      <FlexWidget style={{ width: "match_parent", flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <TextWidget text={title.text} maxLines={1} truncate="END" style={{ fontSize: title.size, fontWeight: "700", color: "#111111" }} />
        <TextWidget text={count.text} maxLines={1} truncate="END" style={{ fontSize: count.size, fontWeight: "600", color: "#0E6FA5" }} />
      </FlexWidget>
      {shown.length === 0 ? (
        <FlexWidget style={{ width: "match_parent", flex: 1, justifyContent: "center", alignItems: "center" }}>
          <TextWidget text={data.empty} style={{ fontSize: 13, color: "#9A9A9A" }} />
        </FlexWidget>
      ) : (
        shown.map((r, i) => {
          const name = fitText(r.patient, Math.max(40, room - 20 - 60 - 24), 13, 10);
          return (
            <FlexWidget
              key={i}
              style={{ width: "match_parent", flexDirection: "row", alignItems: "center", backgroundColor: "#F4F4F4", borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 4 }}
            >
              <FlexWidget style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: (DOT[r.status] ?? "#9A9A9A") as `#${string}`, marginHorizontal: 4 }} />
              <TextWidget text={r.time} maxLines={1} style={{ fontSize: 12, fontWeight: "600", color: "#0E6FA5", width: 56 }} />
              <TextWidget text={name.text} truncate="END" maxLines={1} style={{ fontSize: name.size, color: "#111111" }} />
            </FlexWidget>
          );
        })
      )}
      {more > 0 ? <TextWidget text={`+${more} أخرى`} style={{ fontSize: 11, color: "#9A9A9A" }} /> : null}
    </FlexWidget>
  );
}
