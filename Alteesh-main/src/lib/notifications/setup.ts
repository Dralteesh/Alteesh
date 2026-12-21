import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { ACTION_DONE, ACTION_SNOOZE, CHANNEL, PRAYER_CATEGORY, SNOOZE_MIN } from "./core";

/** قناة الأذان القديمة تُحذف عند البدء (كانت قد أُنشئت بلا صوت على بعض الأجهزة) */
const OLD_ADHAN_CHANNELS = ["prayer_adhan"];

let configured = false;

/** إعداد القنوات والفئات ومعالج العرض. يُستدعى مرة عند بدء التطبيق. */
export async function setupNotifications(): Promise<void> {
  if (configured) return;
  configured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === "android") {
    // قنوات عالية الأولوية: تظهر فوق الشاشة وتُنعكس على الساعة (Xiaomi Watch)
    await Notifications.setNotificationChannelAsync(CHANNEL.events, {
      name: "المواعيد والمناوبات",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 300, 200, 300],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      enableVibrate: true,
    });
    await Notifications.setNotificationChannelAsync(CHANNEL.clinicPrivate, {
      name: "العيادة (محتوى مخفي على القفل)",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 300, 200, 300],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      enableVibrate: true,
    });
    await Notifications.setNotificationChannelAsync(CHANNEL.prayer, {
      name: "أوقات الصلاة",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 400, 200, 400],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      enableVibrate: true,
    });
    // قنوات جديدة: صوت القناة وأهميتها لا يتغيّران بعد إنشائها، فلا نعدّل القناة prayer
    await Notifications.setNotificationChannelAsync(CHANNEL.prayerBefore, {
      name: "قبل الصلاة",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      enableVibrate: true,
    });
    await Notifications.setNotificationChannelAsync(CHANNEL.prayerRepeat, {
      name: "تذكير الصلاة بعد الأذان",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 100, 200],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      enableVibrate: true,
    });
    for (const old of OLD_ADHAN_CHANNELS) {
      await Notifications.deleteNotificationChannelAsync(old).catch(() => undefined);
    }
    await Notifications.setNotificationChannelAsync(CHANNEL.adhan, {
      name: "الأذان",
      importance: Notifications.AndroidImportance.MAX,
      sound: "adhan.mp3",
      // يُشغَّل بمستوى صوت المنبّه ليسمع حتى لو كان الرنين منخفضًا
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.ALARM,
        contentType: Notifications.AndroidAudioContentType.SONIFICATION,
      },
      vibrationPattern: [0, 400, 200, 400],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      enableVibrate: true,
    });
    await Notifications.setNotificationChannelAsync(CHANNEL.quiet, {
      name: "هادئة (وقت الصلاة)",
      importance: Notifications.AndroidImportance.LOW,
      sound: null,
      enableVibrate: false,
    });
    await Notifications.setNotificationChannelAsync(CHANNEL.dhikr, {
      name: "الأذكار",
      importance: Notifications.AndroidImportance.DEFAULT,
      enableVibrate: false,
    });
    await Notifications.setNotificationChannelAsync(CHANNEL.tasks, {
      name: "المهام",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync(CHANNEL.countdowns, {
      name: "العدّادات (لحظاتي)",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  // أزرار الإشعار. opensAppToForeground=true لأن الإجراءات الصامتة غير مضمونة على Android
  await Notifications.setNotificationCategoryAsync(PRAYER_CATEGORY, [
    { identifier: ACTION_DONE, buttonTitle: "صليت ✓", options: { opensAppToForeground: true } },
    {
      identifier: ACTION_SNOOZE,
      buttonTitle: `ذكّرني بعد ${SNOOZE_MIN} د`,
      options: { opensAppToForeground: true },
    },
  ]);
}

/** يطلب إذن الإشعارات (Android 13+) ويعيد true إن مُنح */
export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}
