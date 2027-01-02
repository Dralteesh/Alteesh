// لوحة الأوامر (Ctrl+K): بحث واحد عن مريض أو شاشة أو أمر. الأسهم للتنقّل وEnter للفتح وEsc للإغلاق (Esc يعالجها DesktopShell).
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { buildPalette, flattenPalette, type PaletteContext, type PaletteEntry } from "@/lib/desktop/desktopNav";
import { useClinic } from "@/store/clinic/useClinic";
import { useRecents } from "@/store/clinic/useRecents";

const ROW_H = 52;
const HEAD_H = 34;
const LIST_H = 420;

type Props = { role: PaletteContext["role"]; onClose: () => void; onPick: (e: PaletteEntry) => void };

function Keycap({ text }: { text: string }) {
  return (
    <View style={{ borderRadius: 6, borderWidth: 1, borderColor: Clr.line2, paddingHorizontal: 6, paddingVertical: 1 }}>
      <Text style={{ fontSize: 11, lineHeight: 15, color: Clr.mute, writingDirection: "ltr" }}>{text}</Text>
    </View>
  );
}

export function CommandPalette({ role, onClose, onPick }: Props) {
  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const recents = useRecents((s) => s.items);
  const win = useWindowDimensions();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const scroller = useRef<ScrollView>(null);
  const scrollY = useRef(0);

  const sections = useMemo(() => buildPalette(q, { role, patients, recents, appointments }), [q, role, patients, recents, appointments]);
  const flat = useMemo(() => flattenPalette(sections), [sections]);
  // موضع كل صف داخل القائمة (وهل هو أول صف في قسمه) لإبقاء المحدَّد ظاهرًا
  const tops = useMemo(() => {
    const out: { top: number; first: boolean }[] = [];
    let y = 0;
    for (const s of sections) {
      y += HEAD_H;
      s.entries.forEach((_, i) => {
        out.push({ top: y, first: i === 0 });
        y += ROW_H;
      });
    }
    return out;
  }, [sections]);

  useEffect(() => setSel(0), [q]);

  const live = useRef({ flat, sel, onPick });
  live.current = { flat, sel, onPick };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const { flat: list, sel: cur, onPick: pick } = live.current;
      if (e.code === "ArrowDown" || e.code === "ArrowUp") {
        e.preventDefault();
        if (!list.length) return;
        setSel((cur + (e.code === "ArrowDown" ? 1 : -1) + list.length) % list.length);
      } else if (e.code === "Enter" || e.code === "NumpadEnter") {
        e.preventDefault();
        const hit = list[cur];
        if (hit) pick(hit);
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  useEffect(() => {
    const t = tops[sel];
    if (!t) return;
    // أول صف في قسمه: نُظهر عنوان القسم معه
    const from = t.first ? t.top - HEAD_H : t.top;
    if (from < scrollY.current) scroller.current?.scrollTo({ y: Math.max(0, from), animated: false });
    else if (t.top + ROW_H > scrollY.current + LIST_H) scroller.current?.scrollTo({ y: t.top + ROW_H - LIST_H, animated: false });
  }, [sel, tops]);

  let idx = -1;
  return (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 9000, alignItems: "center" }}>
      <Pressable accessibilityLabel="إغلاق" onPress={onClose} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(15,27,61,.48)" }} />
      <View
        style={{
          marginTop: Math.max(40, win.height * 0.1),
          width: Math.min(660, win.width - 48),
          borderRadius: 20,
          backgroundColor: Clr.surface,
          borderWidth: 1,
          borderColor: Clr.line,
          overflow: "hidden",
          shadowColor: "#0F172A",
          shadowOpacity: 0.28,
          shadowRadius: 28,
          shadowOffset: { width: 0, height: 14 },
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, height: 60, borderBottomWidth: 1, borderBottomColor: Clr.line }}>
          <Ionicons name="search-outline" size={22} color={Clr.mute} />
          <TextInput
            autoFocus
            value={q}
            onChangeText={setQ}
            placeholder="ابحث عن مريض أو شاشة أو أمر"
            placeholderTextColor={Clr.mute}
            accessibilityLabel="بحث وأوامر"
            style={[{ flex: 1, fontSize: 18, color: Clr.ink, textAlign: "right", paddingVertical: 8 }, { outlineWidth: 0 } as object]}
          />
          <Keycap text="Esc" />
        </View>

        <ScrollView
          ref={scroller}
          style={{ maxHeight: LIST_H }}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={(e) => {
            scrollY.current = e.nativeEvent.contentOffset.y;
          }}
        >
          {sections.length === 0 ? (
            <View style={{ padding: 28, alignItems: "center", gap: 6 }}>
              <Text w="semi" style={{ fontSize: 16, color: Clr.ink }}>
                لا نتائج لـ «{q.trim()}»
              </Text>
              <Text style={{ fontSize: 13, color: Clr.mute, textAlign: "center" }}>جرّب جزءًا من اسم المريض أو رقم هاتفه، أو اسم الشاشة.</Text>
            </View>
          ) : (
            sections.map((s) => (
              <View key={s.title}>
                <View style={{ height: HEAD_H, justifyContent: "flex-end", paddingHorizontal: 18, paddingBottom: 4 }}>
                  <Text w="semi" style={{ fontSize: 12.5, color: Clr.mute, textAlign: "right" }}>
                    {s.title}
                  </Text>
                </View>
                {s.entries.map((en) => {
                  idx += 1;
                  const i = idx;
                  const on = i === sel;
                  return (
                    <Pressable
                      key={en.key}
                      onPress={() => onPick(en)}
                      onHoverIn={() => setSel(i)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      style={{ height: ROW_H, flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 8, paddingHorizontal: 10, borderRadius: 12, backgroundColor: on ? Clr.accentBg : "transparent" }}
                    >
                      <View style={{ width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: on ? Clr.accent : Clr.bgSoft }}>
                        <Ionicons name={en.icon as never} size={18} color={on ? Clr.white : Clr.soft} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text w="semi" numberOfLines={1} style={{ fontSize: 15, color: Clr.ink, textAlign: "right" }}>
                          {en.label}
                        </Text>
                        {en.sub ? (
                          <Text numberOfLines={1} style={{ fontSize: 12, color: Clr.mute, textAlign: "right", writingDirection: "ltr" }}>
                            {en.sub}
                          </Text>
                        ) : null}
                      </View>
                      {en.spec ? <Keycap text={en.spec} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ))
          )}
          <View style={{ height: 8 }} />
        </ScrollView>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 18, height: 42, borderTopWidth: 1, borderTopColor: Clr.line, backgroundColor: Clr.surface2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Keycap text="↑↓" />
            <Text style={{ fontSize: 12, color: Clr.mute }}>تنقّل</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Keycap text="Enter" />
            <Text style={{ fontSize: 12, color: Clr.mute }}>فتح</Text>
          </View>
        </View>
      </View>
    </View>
  );
}
