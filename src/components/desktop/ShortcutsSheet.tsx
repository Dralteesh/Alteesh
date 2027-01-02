// ورقة الاختصارات (Ctrl+/ أو F1): العامة والخاصة بالشاشة الحالية.
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { GLOBAL_SHORTCUTS, getScreenShortcuts, type ShortcutGroup } from "@/lib/desktop/desktopNav";

const ORDER: ShortcutGroup[] = ["عام", "تنقّل", "إنشاء"];

function Keycap({ text }: { text: string }) {
  return (
    <View style={{ borderRadius: 7, borderWidth: 1, borderColor: Clr.line2, backgroundColor: Clr.surface2, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Text w="semi" style={{ fontSize: 12.5, lineHeight: 18, color: Clr.ink, writingDirection: "ltr" }}>
        {text}
      </Text>
    </View>
  );
}

function Row({ label, keys }: { label: string; keys: string[] }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 34 }}>
      <Text style={{ flex: 1, fontSize: 14.5, color: Clr.ink, textAlign: "right" }}>{label}</Text>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {keys.map((k) => (
          <Keycap key={k} text={k} />
        ))}
      </View>
    </View>
  );
}

export function ShortcutsSheet({ onClose }: { onClose: () => void }) {
  const win = useWindowDimensions();
  const screen = getScreenShortcuts();
  const wide = win.width >= 900;
  const groups = ORDER.map((g) => ({ title: g, rows: GLOBAL_SHORTCUTS.filter((d) => d.group === g) }));
  return (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 9000, alignItems: "center", justifyContent: "center" }}>
      <Pressable accessibilityLabel="إغلاق" onPress={onClose} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(15,27,61,.48)" }} />
      <View style={{ width: Math.min(820, win.width - 48), maxHeight: win.height - 80, borderRadius: 20, backgroundColor: Clr.surface, borderWidth: 1, borderColor: Clr.line, overflow: "hidden" }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 22, height: 58, borderBottomWidth: 1, borderBottomColor: Clr.line }}>
          <Text w="bold" style={{ flex: 1, fontSize: 18, color: Clr.ink, textAlign: "right" }}>
            اختصارات لوحة المفاتيح
          </Text>
          <Keycap text="Esc" />
        </View>
        <ScrollView contentContainerStyle={{ padding: 22, gap: 22 }}>
          <View style={{ flexDirection: wide ? "row" : "column", gap: 28, alignItems: "flex-start" }}>
            <View style={{ flex: 1, width: "100%", gap: 18 }}>
              {groups.slice(0, 2).map((g) => (
                <View key={g.title}>
                  <Text w="semi" style={{ fontSize: 13, color: Clr.mute, textAlign: "right", marginBottom: 4 }}>
                    {g.title}
                  </Text>
                  {g.rows.map((d) => (
                    <Row key={d.id} label={d.label} keys={[d.spec, ...(d.alt ?? [])]} />
                  ))}
                  {g.title === "عام" ? (
                    <>
                      <Row label="رجوع أو إغلاق" keys={["Esc"]} />
                      <Row label="تراجع (ما دام إشعاره ظاهرًا)" keys={["Ctrl+Z"]} />
                    </>
                  ) : null}
                </View>
              ))}
            </View>
            <View style={{ flex: 1, width: "100%", gap: 18 }}>
              {groups.slice(2).map((g) => (
                <View key={g.title}>
                  <Text w="semi" style={{ fontSize: 13, color: Clr.mute, textAlign: "right", marginBottom: 4 }}>
                    {g.title}
                  </Text>
                  {g.rows.map((d) => (
                    <Row key={d.id} label={d.label} keys={[d.spec, ...(d.alt ?? [])]} />
                  ))}
                </View>
              ))}
              {screen.length > 0 ? (
                <View>
                  <Text w="semi" style={{ fontSize: 13, color: Clr.mute, textAlign: "right", marginBottom: 4 }}>
                    هذه الشاشة
                  </Text>
                  {screen.map((s) => (
                    <Row key={s.spec} label={s.label} keys={[s.spec]} />
                  ))}
                </View>
              ) : null}
            </View>
          </View>
          <Text style={{ fontSize: 12.5, lineHeight: 19, color: Clr.mute, textAlign: "right" }}>
            تعمل الاختصارات مع الكيبورد العربي أيضًا لأنها مربوطة بموضع المفتاح لا بحرفه. مفتاح Alt وحده يفتح قائمة Planner (النسخ الاحتياطي والاستعادة)، لذلك لا نستعمله في الاختصارات.
          </Text>
        </ScrollView>
      </View>
    </View>
  );
}
