import { Alert, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Chip";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import {
  CLINIC_CARD_LABEL,
  CLINIC_TAB_LABEL,
  CLINIC_TABS,
  DENSITIES,
  DENSITY_LABEL,
  PRESETS,
  START_LABEL,
  START_PAGES,
  presetById,
} from "@/lib/uiPrefs";
import { THEMES, THEME_HINT, THEME_IDS, THEME_LABEL } from "@/lib/themePalettes";
import { useUiPrefs } from "@/store/useUiPrefs";
import { toast } from "@/store/useToast";

const opts = <T extends string>(all: readonly T[], label: Record<T, string>) => all.map((v) => ({ value: v, label: label[v] }));

/** شاشة «شكل التطبيق وسرعة الوصول»: أنماط جاهزة + الصفحة الأولى + الكثافة + بطاقات العيادة (ROADMAP 5.7) */
export default function UiPrefsScreen() {
  const s = useUiPrefs();

  const pick = (id: (typeof PRESETS)[number]["id"]) => {
    const p = presetById(id);
    if (!p) return;
    Alert.alert(
      `نمط «${p.label}»`,
      "سيُعاد ترتيب الرئيسية وإخفاء ما لا يلزم، ويُضبط فتح التطبيق على العيادة وترتيب بطاقاتها. لا تتأثر أي بيانات (مرضى، مواعيد، مال). يمكنك التراجع بعدها بضغطة.",
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "طبّق",
          onPress: () => {
            s.applyPreset(id);
            toast("طُبّق النمط. «تراجع» يعيد ما كان.", "success");
          },
        },
      ],
    );
  };

  return (
    <Screen title="شكل التطبيق" subtitle="أنماط جاهزة وتخصيص سريع" back>
      <SectionHeader title="أنماط جاهزة حسب التخصص" />
      {PRESETS.map((p) => {
        const on = s.presetId === p.id;
        return (
          <Pressable key={p.id} onPress={() => pick(p.id)} accessibilityLabel={`نمط ${p.label}`} className="mb-2">
            <Card className="flex-row items-center gap-3" >
              <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={22} color={on ? Clr.accent : Clr.faint} />
              <View className="flex-1">
                <Text w="semi">{p.label}{on ? "  ✓ مُطبَّق" : ""}</Text>
                <Text className="text-sm text-muted">{p.hint}</Text>
              </View>
            </Card>
          </Pressable>
        );
      })}
      {s.undo ? (
        <View className="mt-1">
          <Button
            label="تراجع عن آخر نمط"
            variant="outline"
            onPress={() => {
              s.undoPreset();
              toast("رجع ما كان قبل النمط.", "success");
            }}
          />
        </View>
      ) : null}

      <SectionHeader title="الصفحة الأولى" />
      <Card>
        <Text className="text-sm text-muted mb-2">الشاشة التي يفتح عليها التطبيق عند تشغيله (لا عند كل رجوع للرئيسية).</Text>
        <View className="flex-row flex-wrap gap-2">
          {START_PAGES.map((v) => {
            const on = s.startPage === v;
            return (
              <Pressable
                key={v}
                onPress={() => s.setStartPage(v)}
                className="rounded-full px-4 py-2 border"
                style={{ minHeight: 44, justifyContent: "center", backgroundColor: on ? Clr.navy : Clr.surface, borderColor: on ? Clr.ink : Clr.line }}
              >
                <Text w="semi" style={{ color: on ? Clr.white : Clr.soft }}>{START_LABEL[v]}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <SectionHeader title="الألوان" />
      <Card>
        <Text className="text-sm text-muted mb-2">يتغيّر فورًا. للوضع النهاري والواجهة الكلاسيكية؛ الوضع الليلي له إعداده في «المظهر».</Text>
        {THEME_IDS.map((id, i) => {
          const on = s.theme === id;
          const p = id === "default" ? { page: "#F4F4F4", surface: "#FFFFFF", accent: "#0E6FA5" } : THEMES[id];
          return (
            <Pressable
              key={id}
              onPress={() => s.setTheme(id)}
              accessibilityLabel={`ثيم ${THEME_LABEL[id]}`}
              className="flex-row items-center gap-3 py-3"
              style={{ borderTopWidth: i ? 1 : 0, borderTopColor: Clr.line, minHeight: 56 }}
            >
              <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={22} color={on ? Clr.accent : Clr.faint} />
              <View className="flex-1">
                <Text w="semi">{THEME_LABEL[id]}{on ? "  ✓" : ""}</Text>
                <Text className="text-sm text-muted">{THEME_HINT[id]}</Text>
              </View>
              <View className="flex-row rounded-xl overflow-hidden border" style={{ borderColor: "#00000022", width: 66, height: 30 }}>
                <View style={{ flex: 1, backgroundColor: p.page }} />
                <View style={{ flex: 1, backgroundColor: p.surface }} />
                <View style={{ flex: 1, backgroundColor: p.accent }} />
              </View>
            </Pressable>
          );
        })}
      </Card>

      <SectionHeader title="كثافة العرض" />
      <Card>
        <Text className="text-sm text-muted mb-2">«مضغوطة» تقلّل المسافات والارتفاعات في الواجهتين (الكلاسيكية وbento): البطاقات والحقول والأزرار والقوائم، فيظهر أكثر في الشاشة. الخطوط لا تتغيّر، والأزرار تبقى بحجم مريح للّمس.</Text>
        <Segmented value={s.density} onChange={s.setDensity} options={opts(DENSITIES, DENSITY_LABEL)} />
      </Card>

      <SectionHeader title="وضع «أثناء الكرسي»" />
      <Card>
        <Text className="text-sm text-muted mb-2">يكبّر الأزرار ويقلّل النص في «على الكرسي الآن» وورقة إنهاء الزيارة، لتستعملها بالقفازات. يمكنك تبديله أيضًا من «على الكرسي الآن» مباشرة.</Text>
        <Segmented
          value={s.chairMode ? "on" : "off"}
          onChange={(v) => s.setChairMode(v === "on")}
          options={[
            { value: "off", label: "عادي" },
            { value: "on", label: "أثناء الكرسي" },
          ]}
        />
      </Card>

      <SectionHeader title="ألوان أنواع المرضى" />
      <Card>
        <Text className="text-sm text-muted mb-2">لون ثابت لكل نوع (تقويم، تيجان، زرع، أطفال، عصب) يظهر في شارة «اليوم» وبطاقات الجدول وقائمة المرضى، لتتعرّف على النوع بنظرة. اختياري، ومطفأ افتراضيًا.</Text>
        <Segmented
          value={s.typeColors ? "on" : "off"}
          onChange={(v) => s.setTypeColors(v === "on")}
          options={[
            { value: "off", label: "بلا ألوان" },
            { value: "on", label: "ألوان الأنواع" },
          ]}
        />
      </Card>

      <SectionHeader title="شاشة العيادة" />
      <Card>
        <Text className="text-sm text-muted mb-2">التبويب الذي تفتح عليه العيادة:</Text>
        <Segmented value={s.clinicTab} onChange={s.setClinicTab} options={opts(CLINIC_TABS, CLINIC_TAB_LABEL)} />
        <Text className="text-sm text-muted mt-4 mb-1">بطاقات أعلى الشاشة (رتّبها أو أخفِها):</Text>
        {s.clinicCards.map((c, i) => (
          <View key={c.id} className="flex-row items-center gap-2 py-2" style={{ borderTopWidth: i ? 1 : 0, borderTopColor: Clr.line }}>
            <Text w="semi" className="flex-1" style={{ opacity: c.hidden ? 0.5 : 1 }}>{CLINIC_CARD_LABEL[c.id]}{c.hidden ? " (مخفية)" : ""}</Text>
            <IconBtn icon="arrow-up" label="أعلى" disabled={i === 0} onPress={() => s.moveClinicCard(c.id, -1)} />
            <IconBtn icon="arrow-down" label="أسفل" disabled={i === s.clinicCards.length - 1} onPress={() => s.moveClinicCard(c.id, 1)} />
            <IconBtn icon={c.hidden ? "eye-off-outline" : "eye-outline"} label={c.hidden ? "إظهار" : "إخفاء"} onPress={() => s.toggleClinicCard(c.id)} />
          </View>
        ))}
      </Card>

      <View className="mt-5">
        <Button
          label="إعادة كل شيء للوضع الأصلي"
          variant="outline"
          onPress={() =>
            Alert.alert("إعادة الضبط؟", "يرجع ترتيب الرئيسية وبطاقات العيادة والصفحة الأولى والكثافة إلى الأصل. لا تتأثر أي بيانات.", [
              { text: "إلغاء", style: "cancel" },
              { text: "أعد", style: "destructive", onPress: () => s.reset() },
            ])
          }
        />
      </View>
      <Text className="text-xs text-muted mt-3 leading-5">ترتيب كتل الرئيسية وأحجامها بالتفصيل: اضغط مطوّلًا في فراغ الرئيسية.</Text>
    </Screen>
  );
}

function IconBtn({ icon, label, onPress, disabled }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityLabel={label}
      className="w-11 h-11 rounded-full items-center justify-center border"
      style={{ borderColor: Clr.line, backgroundColor: Clr.surface, opacity: disabled ? 0.35 : 1 }}
    >
      <Ionicons name={icon} size={18} color={Clr.ink} />
    </Pressable>
  );
}
