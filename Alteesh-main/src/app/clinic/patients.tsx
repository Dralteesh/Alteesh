import { useCallback, useEffect, useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { PatientsPane } from "@/components/clinic/hub/PatientsPane";
import { PatientView } from "@/components/clinic/patient/PatientView";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { withAccess } from "@/hooks/useRole";

/** أقل عرض للمحتوى (دون الشريط الجانبي) لإظهار القائمة والتفاصيل معًا. أضيق من ذلك: قائمة فقط وفتح الملف شاشة كاملة */
const SPLIT_MIN = 820;

/**
 * المرضى: قائمة على اليمين وملف المريض على اليسار في الشاشة نفسها (ويندوز).
 * المريض المحدَّد في معامل المسار `id`، فيُستعاد برابط ويعمل الرجوع.
 */
function PatientsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const selected = id || undefined;
  const [w, setW] = useState(0);
  const split = w >= SPLIT_MIN;

  // نافذة ضيقة وفيها معامل id (رابط من لوحة الأوامر مثلًا): افتح الملف شاشة كاملة بدل قائمة بلا تفاصيل
  useEffect(() => {
    if (w > 0 && !split && selected) router.replace({ pathname: "/clinic/patient/[id]", params: { id: selected } });
  }, [w, split, selected, router]);

  const select = useCallback(
    (pid: string) => {
      if (split) router.setParams({ id: pid });
      else router.push({ pathname: "/clinic/patient/[id]", params: { id: pid } });
    },
    [split, router],
  );

  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: Clr.page }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      {/* أول عنصر يقع يمينًا (RTL): القائمة */}
      <View style={split ? { width: Math.max(340, Math.min(420, w * 0.3)), borderLeftWidth: 1, borderLeftColor: Clr.line } : { flex: 1 }}>
        <PatientsPane selectedId={selected} onSelect={select} />
      </View>
      {split ? (
        <View style={{ flex: 1, minWidth: 0 }}>
          {selected ? (
            <PatientView key={selected} id={selected} embedded onGone={() => router.setParams({ id: "" })} />
          ) : (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 }}>
              <Ionicons name="people-outline" size={56} color={Clr.faint} />
              <Text w="bold" style={{ fontSize: 20, color: Clr.ink }}>
                اختر مريضًا من القائمة
              </Text>
              <Text style={{ fontSize: 14, color: Clr.mute, textAlign: "center" }}>
                يظهر ملفه هنا مباشرة. استعمل الأسهم للتنقّل، و/ للبحث، وCtrl+N لمريض جديد.
              </Text>
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

export default withAccess(PatientsScreen, "clinic_patients");
