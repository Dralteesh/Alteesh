import React from "react";
import { sizeOf } from "@/widgets/fit";
import { Platform } from "react-native";
import {
  loadClinicWidgetData,
  loadClinicListWidgetData,
  loadClinicMoneyWidgetData,
  loadQuranWidgetData,
  loadTasksWidgetData,
  loadWeatherWidgetData,
  loadWidgetData,
} from "@/widgets/widgetData";

/**
 * يطلب تحديث كل الودجات فور تغيّر البيانات داخل التطبيق.
 * يتجاهل الأخطاء بصمت (Expo Go لا يحتوي الوحدة الأصلية).
 */
export async function refreshWidgets(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requestWidgetUpdate } = require("react-native-android-widget");
    const mods = {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      TodayWidget: require("@/widgets/TodayWidget").TodayWidget,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      PrayerWidget: require("@/widgets/PrayerWidget").PrayerWidget,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      WeatherWidget: require("@/widgets/WeatherWidget").WeatherWidget,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      TasksWidget: require("@/widgets/TasksWidget").TasksWidget,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      ClinicWidget: require("@/widgets/ClinicWidget").ClinicWidget,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      ClinicListWidget: require("@/widgets/ClinicListWidget").ClinicListWidget,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      ClinicTomorrowWidget: require("@/widgets/ClinicListWidget").ClinicListWidget,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      ClinicMoneyWidget: require("@/widgets/ClinicMoneyWidget").ClinicMoneyWidget,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      QuranWidget: require("@/widgets/QuranWidget").QuranWidget,
    };

    const [today, weather, tasks, clinic, quran, clinicToday, clinicTomorrow, clinicMoney] = await Promise.all([
      loadWidgetData(4),
      loadWeatherWidgetData(false),
      loadTasksWidgetData(4),
      loadClinicWidgetData(),
      loadQuranWidgetData(),
      loadClinicListWidgetData("today"),
      loadClinicListWidgetData("tomorrow"),
      loadClinicMoneyWidgetData(),
    ]);
    const jobs: [string, object][] = [
      ["WeatherWidget", weather],
      ["TodayWidget", today],
      ["PrayerWidget", today],
      ["TasksWidget", tasks],
      ["ClinicWidget", clinic],
      ["ClinicListWidget", clinicToday],
      ["ClinicTomorrowWidget", clinicTomorrow],
      ["ClinicMoneyWidget", clinicMoney],
      ["QuranWidget", quran],
    ];
    for (const [widgetName, data] of jobs) {
      const Comp = mods[widgetName as keyof typeof mods] as React.ComponentType<{ data: never; size?: { w: number; h: number } }>;
      await requestWidgetUpdate({
        widgetName,
        renderWidget: (info: { width?: number; height?: number }) => React.createElement(Comp, { data: data as never, size: sizeOf(info) }),
        widgetNotFound: () => {},
      });
    }
  } catch {
    // الودجت غير متاح (Expo Go أو لم يُضف بعد)
  }
}
