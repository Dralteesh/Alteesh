import { useEffect, useState } from "react";
import { View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { GUIDE_VERSION, guideMode, promptItems } from "@/lib/featureGuide";
import { useDevice } from "@/store/useDevice";
import { useLockUi } from "@/store/useLockUi";
import { useSettings } from "@/store/useSettings";

type Icon = keyof typeof Ionicons.glyphMap;

/**
 * نافذة الدليل التلقائية: «جولة سريعة» عند أول فتح بعد الإعداد الأولي، و«ما الجديد» حين تُضاف ميزات.
 * تظهر مرة واحدة لكل إصدار على هذا الجهاز، ولا تظهر فوق شاشة الإعداد ولا فوق القفل ولا في نافذة المنبّه.
 */
export function GuidePrompt() {
  const router = useRouter();
  const pathname = usePathname();
  const onboarded = useSettings((s) => s.onboarded);
  const seen = useDevice((s) => s.guideSeen);
  const covering = useLockUi((s) => s.covering);
  const [hydrated, setHydrated] = useState(() => useDevice.persist.hasHydrated());
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (hydrated) return;
    const off = useDevice.persist.onFinishHydration(() => setHydrated(true));
    if (useDevice.persist.hasHydrated()) setHydrated(true);
    return off;
  }, [hydrated]);

  const blocked = pathname.startsWith("/onboarding") || pathname.startsWith("/ringing") || pathname.startsWith("/guide");
  const mode = guideMode(seen);

  // مهلة قصيرة بعد الوصول للشاشة الرئيسية حتى لا تتزاحم مع التحميل
  useEffect(() => {
    if (!hydrated || !onboarded || blocked || covering || !mode) {
      setReady(false);
      return;
    }
    const t = setTimeout(() => setReady(true), 1200);
    return () => clearTimeout(t);
  }, [hydrated, onboarded, blocked, covering, mode]);

  const items = promptItems(seen);
  if (!ready || dismissed || !mode || items.length === 0) return null;

  const done = () => {
    useDevice.getState().set({ guideSeen: GUIDE_VERSION });
    setDismissed(true);
  };
  const openGuide = () => {
    done();
    router.push("/guide" as never);
  };

  return (
    <Sheet visible onClose={done} title={mode === "tour" ? "جولة سريعة في التطبيق" : "ما الجديد في التطبيق"}>
      <Text className="text-sm text-muted mb-3">
        {mode === "tour"
          ? "هذه أهم الأماكن التي تحتاجها. تجد الشرح الكامل بالخطوات في أي وقت من الإعدادات ← «دليل الميزات»."
          : "أُضيفت ميزات جديدة منذ آخر مرة. هذا مختصرها، وخطواتها كاملة في «دليل الميزات»."}
      </Text>
      {items.map((it) => (
        <View key={it.id} className="flex-row gap-3 mb-4">
          <View className="w-10 h-10 rounded-xl items-center justify-center" style={{ backgroundColor: Clr.tint("#E8F1F7") }}>
            <Ionicons name={it.icon as Icon} size={20} color={Clr.accent} />
          </View>
          <View className="flex-1">
            <Text w="semi">{it.title}</Text>
            <Text className="text-sm text-muted">{it.what}</Text>
            <Text className="text-xs mt-1" style={{ color: Clr.accent }}>{it.where}</Text>
          </View>
        </View>
      ))}
      <View className="gap-2 mb-2">
        <Button label="افتح الدليل بالخطوات" icon="book-outline" onPress={openGuide} />
        <Button label="فهمت" variant="soft" onPress={done} />
      </View>
    </Sheet>
  );
}
