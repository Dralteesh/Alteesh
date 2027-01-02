// ويندوز: Alert.alert في react-native-web بلا أثر، فنستبدله مرة واحدة هنا بنافذتي المتصفح (المنطق في src/web/alertCore.js).
// يُستورد من _layout.tsx مبكرًا؛ كل الشاشات تستعمل Alert من react-native فتستفيد دون تعديل.
import { Alert } from "react-native";
import { createAlert } from "../../web/alertCore";

const w = globalThis as unknown as { alert?: (m: string) => void; confirm?: (m: string) => boolean };
if (typeof w.alert === "function" || typeof w.confirm === "function") {
  (Alert as unknown as { alert: unknown }).alert = createAlert({
    alert: (m) => w.alert?.(m),
    confirm: (m) => (w.confirm ? w.confirm(m) : false),
  });
}
