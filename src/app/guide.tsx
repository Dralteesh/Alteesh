import { useState } from "react";
import { TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Pressable } from "@/components/ui/Press";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { GUIDE_VERSION, guideSections, isNewItem, type GuideItem } from "@/lib/guide/featureGuide";
import { inputAlign } from "@/lib/platform/rtl";
import { useDevice } from "@/store/settings/useDevice";

type Icon = keyof typeof Ionicons.glyphMap;

function GuideCard({ item, isNew, open, onToggle }: { item: GuideItem; isNew: boolean; open: boolean; onToggle: () => void }) {
  const router = useRouter();
  return (
    <Card>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityLabel={item.title} accessibilityState={{ expanded: open }} className="flex-row items-center gap-3">
        <View className="w-10 h-10 rounded-xl items-center justify-center" style={{ backgroundColor: Clr.tint("#E8F1F7") }}>
          <Ionicons name={item.icon as Icon} size={20} color={Clr.accent} />
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text w="semi" className="flex-shrink">{item.title}</Text>
            {isNew ? (
              <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: Clr.accent }}>
                <Text className="text-xs" style={{ color: "#fff" }}>جديد</Text>
              </View>
            ) : null}
          </View>
          <Text className="text-sm text-muted">{item.what}</Text>
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={Clr.mute} />
      </Pressable>
      {open ? (
        <View className="mt-3">
          <Text className="text-xs mb-2" style={{ color: Clr.accent }}>المسار: {item.where}</Text>
          {item.steps.map((st, i) => (
            <Text key={i} className="text-sm mb-1">{i + 1}. {st}</Text>
          ))}
          {item.note ? <Text className="text-xs text-muted mt-2">{item.note}</Text> : null}
          {item.href ? (
            <View className="mt-3">
              <Button small label={item.hrefLabel ?? "افتح"} icon="open-outline" onPress={() => router.push(item.href as never)} />
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

/** دليل الميزات: شرح كل ميزة وأين تجدها وخطواتها. يُفتح من الإعدادات أو من نافذة الجولة. */
export default function GuideScreen() {
  const seen = useDevice((s) => s.guideSeen);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const sections = guideSections(q);
  // رأى هذا الجهاز الدليل كاملًا بفتحه: تُعلَّم النسخة الحالية مقروءة عند الخروج منه لا عند الدخول (لتبقى شارات «جديد» ظاهرة الآن)
  const markSeen = () => {
    if ((useDevice.getState().guideSeen ?? 0) < GUIDE_VERSION) useDevice.getState().set({ guideSeen: GUIDE_VERSION });
  };
  return (
    <Screen title="دليل الميزات" subtitle="أين تجد كل شيء وكيف تستعمله" back>
      <View className="flex-row items-center gap-2 rounded-xl border border-line bg-surface px-3 mb-3">
        <Ionicons name="search" size={18} color={Clr.mute} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="ابحث: وصفة، دواء، فاتورة..."
          placeholderTextColor={Clr.mute}
          style={{ flex: 1, paddingVertical: 10, fontFamily: "Cairo_400Regular", fontSize: 15, textAlign: inputAlign() }}
          accessibilityLabel="بحث في الدليل"
          onBlur={markSeen}
        />
      </View>
      {sections.length === 0 ? <Text className="text-muted text-center my-6">لا نتيجة. جرّب كلمة أخرى.</Text> : null}
      {sections.map((sec) => (
        <View key={sec.group} className="mb-2">
          <SectionHeader title={sec.label} />
          <View className="gap-2">
            {sec.items.map((it) => (
              <GuideCard
                key={it.id}
                item={it}
                isNew={isNewItem(it, seen)}
                open={openId === it.id}
                onToggle={() => {
                  setOpenId(openId === it.id ? null : it.id);
                  markSeen();
                }}
              />
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}
