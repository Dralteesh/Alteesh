import { toast } from "@/store/ui/useToast";

/**
 * أدوات الهاتف: جهات الاتصال، التقويم، الحافظة، المعرض.
 * كل مكتبة تُحمَّل عند الحاجة، فإن غابت الوحدة الأصلية (APK قديم) تظهر رسالة بدل أن ينهار التطبيق.
 */

const needRebuild = () => toast("هذه الميزة تحتاج تحديث التطبيق (APK الأحدث).", "warn");

/** يفتح منتقي جهات الاتصال في النظام (بلا إذن) ويعيد الاسم والرقم المختارين */
export async function pickContact(): Promise<{ name: string; phone?: string } | null> {
  let C: any;
  try {
    C = require("expo-contacts");
  } catch {
    needRebuild();
    return null;
  }
  try {
    const c = await C.presentContactPickerAsync();
    if (!c) return null;
    const name = [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || c.name || "";
    const phone: string | undefined = c.phoneNumbers?.[0]?.number;
    return { name, phone };
  } catch {
    toast("تعذّر فتح جهات الاتصال.", "warn");
    return null;
  }
}

/** يفتح شاشة إضافة حدث في تقويم الهاتف مُعبّأة (بلا إذن) */
export async function addToPhoneCalendar(ev: { title: string; date: string; startTime: string; durationMin: number; notes?: string }) {
  let Cal: any;
  try {
    Cal = require("expo-calendar");
  } catch {
    needRebuild();
    return;
  }
  try {
    const [y, m, d] = ev.date.split("-").map(Number);
    const [hh, mm] = ev.startTime.split(":").map(Number);
    const start = new Date(y, m - 1, d, hh, mm);
    const end = new Date(start.getTime() + (ev.durationMin || 30) * 60000);
    await Cal.createEventInCalendarAsync({ title: ev.title, startDate: start, endDate: end, notes: ev.notes });
  } catch {
    toast("تعذّر فتح التقويم.", "warn");
  }
}

/** ينسخ نصًا إلى الحافظة ويعرض إشعارًا */
export async function copyText(text: string, what = "النص") {
  try {
    const Clip = require("expo-clipboard");
    await Clip.setStringAsync(text);
    toast(`تم نسخ ${what}`, "success");
  } catch {
    needRebuild();
  }
}

/** يحفظ صورة في معرض الهاتف (يطلب إذن الكتابة فقط) */
export async function saveImageToGallery(uri: string): Promise<boolean> {
  let M: any;
  try {
    M = require("expo-media-library");
  } catch {
    needRebuild();
    return false;
  }
  try {
    const perm = await M.requestPermissionsAsync(true);
    if (!perm.granted) {
      toast("اسمح بالوصول للصور لحفظها في المعرض.", "warn");
      return false;
    }
    await M.saveToLibraryAsync(uri);
    toast("حُفظت الصورة في المعرض", "success");
    return true;
  } catch {
    toast("تعذّر حفظ الصورة.", "warn");
    return false;
  }
}

/** هل الجهاز متصل بالإنترنت؟ عند الشك (وحدة غائبة أو خطأ) نعتبره متصلًا كي لا نمنع المزامنة بلا سبب */
export async function isOnline(): Promise<boolean> {
  try {
    const N = require("expo-network");
    const s = await N.getNetworkStateAsync();
    return s.isConnected !== false && s.isInternetReachable !== false;
  } catch {
    return true;
  }
}

/** يستدعي cb عند عودة الاتصال بعد انقطاع؛ يعيد دالة الإلغاء */
export function onNetworkBack(cb: () => void): () => void {
  try {
    const N = require("expo-network");
    let was = true;
    const sub = N.addNetworkStateListener((s: { isConnected?: boolean; isInternetReachable?: boolean }) => {
      const on = s.isConnected !== false && s.isInternetReachable !== false;
      if (on && !was) cb();
      was = on;
    });
    return () => sub?.remove?.();
  } catch {
    return () => undefined;
  }
}

/** مستوى البطارية (0..1) وهل الشاحن موصول، أو null إن تعذّر القراءة */
export async function batteryInfo(): Promise<{ level: number; charging: boolean } | null> {
  try {
    const B = require("expo-battery");
    const [level, state] = await Promise.all([B.getBatteryLevelAsync(), B.getBatteryStateAsync()]);
    if (typeof level !== "number" || level < 0) return null;
    return { level, charging: state === B.BatteryState.CHARGING || state === B.BatteryState.FULL };
  } catch {
    return null;
  }
}

/** يرفع سطوع الشاشة إلى الأقصى داخل التطبيق فقط، أو يعيده لقيمة النظام (لا يحتاج إذنًا) */
export async function setMaxBrightness(on: boolean): Promise<void> {
  try {
    const B = require("expo-brightness");
    if (on) await B.setBrightnessAsync(1);
    else await B.restoreSystemBrightnessAsync();
  } catch {
    // الوحدة غائبة: نتجاهل بصمت
  }
}

/** يفتح شاشة إعدادات أندرويد محددة (مع رجوع لإعدادات التطبيق عند الفشل) */
export async function openAndroidSetting(kind: "battery" | "exactAlarm" | "notifications") {
  const { Linking } = require("react-native");
  const pkg: string = require("expo-constants").default?.expoConfig?.android?.package ?? "com.doctorplanner.app";
  try {
    const IL = require("expo-intent-launcher");
    if (kind === "battery") await IL.startActivityAsync("android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS");
    else if (kind === "exactAlarm") await IL.startActivityAsync("android.settings.REQUEST_SCHEDULE_EXACT_ALARM", { data: `package:${pkg}` });
    else await IL.startActivityAsync("android.settings.APP_NOTIFICATION_SETTINGS", { extra: { "android.provider.extra.APP_PACKAGE": pkg } });
  } catch {
    try {
      await Linking.openSettings();
    } catch {
      toast("تعذّر فتح الإعدادات.", "warn");
    }
  }
}

/** يضبط لون أزرار شريط التنقل ليناسب الوضع (فاتح/ليلي)، وخلفية النظام لمنع الوميض الأبيض */
export async function applySystemChrome(dark: boolean): Promise<void> {
  try {
    await require("expo-system-ui").setBackgroundColorAsync(dark ? "#0E131C" : "#FFFFFF");
  } catch {
    // اختياري
  }
  try {
    await require("expo-navigation-bar").setButtonStyleAsync(dark ? "light" : "dark");
  } catch {
    // اختياري
  }
}
