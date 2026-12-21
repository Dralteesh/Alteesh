import { Alert, Platform } from "react-native";

/** تأكيد قبل إجراء مدمّر. على ويندوز (الويب) Alert.alert لا يفعل شيئًا، فنستعمل نافذة التأكيد الأصلية */
export function confirmAction(title: string, message: string, onOk: () => void, okLabel = "حذف"): void {
  if (Platform.OS === "web") {
    const ask = (globalThis as { confirm?: (m: string) => boolean }).confirm;
    if (typeof ask === "function" && ask(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [
    { text: "إلغاء", style: "cancel" },
    { text: okLabel, style: "destructive", onPress: onOk },
  ]);
}
