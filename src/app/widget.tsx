// شاشة نافذة ودجت سطح المكتب (ويندوز). تُحمَّل من main.js في نافذة صغيرة شفافة (انظر _layout: شجرة دنيا).
import { useEffect } from "react";
import { View } from "react-native";
import { WidgetBody } from "@/components/widgets/DesktopWidgets";
import { widgetKind } from "@/lib/desktop/desktopWindows";
import { startViewerSync } from "@/lib/sync/viewerSync";

export default function WidgetScreen() {
  const kind = widgetKind();
  // تتحدّث وحدها حين تحفظ النافذة الرئيسية (مواعيد، إعدادات الصلاة…)
  useEffect(() => startViewerSync(), []);
  if (!kind) return null;
  return (
    <View style={{ flex: 1, backgroundColor: "transparent" }}>
      <WidgetBody kind={kind} />
    </View>
  );
}
