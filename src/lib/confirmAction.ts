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

/** سؤال بجوابين ينفّذ كلٌّ منهما فعلًا. على ويندوز: «موافق» = الأول و«إلغاء» = الثاني */
export function askChoice(title: string, message: string, yes: [string, () => void], no: [string, () => void]): void {
  if (Platform.OS === "web") {
    const ask = (globalThis as { confirm?: (m: string) => boolean }).confirm;
    if (typeof ask !== "function") return no[1]();
    return ask(`${title}\n\n${message}\n\nموافق = ${yes[0]}\nإلغاء = ${no[0]}`) ? yes[1]() : no[1]();
  }
  Alert.alert(title, message, [
    { text: no[0], onPress: no[1] },
    { text: yes[0], onPress: yes[1] },
  ]);
}
