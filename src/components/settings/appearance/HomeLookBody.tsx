import { Switch, View } from "react-native";
import { useRouter } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { TimelinePrefsPanel } from "@/components/home/TimelinePrefsPanel";
import { Clr } from "@/design/ui";
import { useSettings } from "@/store/settings/useSettings";

/** قسم «الرئيسية»: ما يظهر فيها، الجدول الأسبوعي، وفتح ترتيب الكتل */
export function HomeLookBody() {
  const s = useSettings();
  const router = useRouter();
  return (
    <>
      <SectionHeader title="الشاشة الرئيسية" />
      <Card>
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pe-3">
            <Text w="semi">إظهار المستندات الأخيرة</Text>
            <Text className="text-xs text-muted">آخر 3 مستندات أضفتها تحت المهام</Text>
          </View>
          <Switch
            value={s.homeShowDocs}
            onValueChange={(v) => s.update({ homeShowDocs: v })}
            trackColor={{ true: Clr.accent, false: Clr.line2 }}
            thumbColor={Clr.white}
          />
        </View>
      </Card>

      <SectionHeader title="الجدول الأسبوعي (الرئيسية)" />
      <Card>
        <TimelinePrefsPanel />
      </Card>

      <SectionHeader title="ترتيب كتل الرئيسية وأحجامها" />
      <Card>
        <Button label="تخصيص الرئيسية" icon="grid-outline" variant="soft" onPress={() => router.push("/?customize=1" as never)} />
      </Card>
    </>
  );
}
