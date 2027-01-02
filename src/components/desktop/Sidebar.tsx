// الشريط الجانبي لنسخة ويندوز (يمين الشاشة لأن الاتجاه RTL). كحلي الشعار + عاجي الأسنان، ويعرض اختصار كل شاشة بجانبها.
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Logo } from "@/components/app/Logo";
import { Text } from "@/components/ui/Text";
import type { NavItem } from "@/lib/desktop/desktopNav";

export const RAIL_W = 232;
export const RAIL_W_COLLAPSED = 68;
const NAVY = "#0F1B3D";
const CREAM = "#F3EBDD";
const MUTE = "#AFC0DA";
const HOVER = "rgba(255,255,255,.09)";
const LINE = "rgba(255,255,255,.12)";

function Keycap({ text, on }: { text: string; on?: boolean }) {
  return (
    <View style={{ borderRadius: 6, borderWidth: 1, borderColor: on ? "rgba(15,27,61,.28)" : "rgba(255,255,255,.22)", paddingHorizontal: 5, paddingVertical: 1 }}>
      <Text style={{ fontSize: 10.5, lineHeight: 14, color: on ? NAVY : MUTE, writingDirection: "ltr" }}>{text}</Text>
    </View>
  );
}

type RowProps = {
  icon: string;
  label: string;
  collapsed: boolean;
  keycap?: string;
  active?: boolean;
  chip?: boolean;
  onPress: () => void;
};

function RailButton({ icon, label, collapsed, keycap, active, chip, onPress }: RowProps) {
  const [hover, setHover] = useState(false);
  const ref = useRef<View>(null);
  // تلميح أصلي للمتصفح عند الطيّ (الأيقونة وحدها لا تكفي)
  useEffect(() => {
    const el = ref.current as unknown as HTMLElement | null;
    if (!el?.setAttribute) return;
    if (collapsed) el.setAttribute("title", label);
    else el.removeAttribute("title");
  }, [collapsed, label]);
  const bg = active ? CREAM : chip ? (hover ? "rgba(255,255,255,.15)" : "rgba(255,255,255,.08)") : hover ? HOVER : "transparent";
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: collapsed ? "center" : "flex-start",
        gap: 12,
        height: 44,
        paddingHorizontal: collapsed ? 0 : 12,
        borderRadius: 14,
        backgroundColor: bg,
      }}
    >
      <Ionicons name={icon as never} size={21} color={active ? NAVY : chip ? CREAM : MUTE} />
      {collapsed ? null : (
        <Text w={active ? "bold" : "semi"} numberOfLines={1} style={{ flex: 1, fontSize: 15, textAlign: "right", color: active ? NAVY : chip ? MUTE : "#DCE5F3" }}>
          {label}
        </Text>
      )}
      {collapsed || !keycap ? null : <Keycap text={keycap} on={active} />}
    </Pressable>
  );
}

type Props = {
  /** عناصر مثبّتة أعلى القائمة بلا اختصار رقمي (الرئيسية، الصلاة) */
  pinned: NavItem[];
  items: NavItem[];
  settings: NavItem | null;
  activeId: string | null;
  collapsed: boolean;
  /** معرّف العنصر ← اختصاره (Ctrl+1…) */
  specs: Record<string, string>;
  clinicName: string;
  logoUri?: string;
  onNav: (item: NavItem) => void;
  onSearch: () => void;
  onLock: () => void;
  onToggle: () => void;
};

export function Sidebar({ pinned, items, settings, activeId, collapsed, specs, clinicName, logoUri, onNav, onSearch, onLock, onToggle }: Props) {
  return (
    <View role="navigation" style={{ width: collapsed ? RAIL_W_COLLAPSED : RAIL_W, backgroundColor: NAVY, paddingTop: 16, paddingBottom: 12, paddingHorizontal: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: collapsed ? "center" : "flex-start", gap: 10, paddingHorizontal: collapsed ? 0 : 4 }}>
        <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: CREAM, alignItems: "center", justifyContent: "center" }}>
          <Logo uri={logoUri} size={32} clinic />
        </View>
        {collapsed ? null : (
          <Text w="bold" numberOfLines={2} style={{ flex: 1, fontSize: 15, lineHeight: 21, color: CREAM, textAlign: "right" }}>
            {clinicName || "Planner"}
          </Text>
        )}
      </View>

      <View style={{ marginTop: 16 }}>
        <RailButton chip icon="search-outline" label="بحث وأوامر" collapsed={collapsed} keycap="Ctrl+K" onPress={onSearch} />
      </View>

      <ScrollView style={{ flex: 1, marginTop: 14 }} contentContainerStyle={{ gap: 4 }} showsVerticalScrollIndicator={false}>
        {pinned.length ? (
          <>
            {pinned.map((it) => (
              <RailButton key={it.id} icon={it.icon} label={it.label} collapsed={collapsed} active={activeId === it.id} onPress={() => onNav(it)} />
            ))}
            <View style={{ height: 1, backgroundColor: LINE, marginVertical: 6 }} />
          </>
        ) : null}
        {items.map((it) => (
          <RailButton key={it.id} icon={it.icon} label={it.label} collapsed={collapsed} keycap={specs[it.id]} active={activeId === it.id} onPress={() => onNav(it)} />
        ))}
      </ScrollView>

      <View style={{ height: 1, backgroundColor: LINE, marginVertical: 10 }} />
      <View style={{ gap: 4 }}>
        {settings ? <RailButton icon={settings.icon} label={settings.label} collapsed={collapsed} keycap={specs[settings.id]} active={activeId === settings.id} onPress={() => onNav(settings)} /> : null}
        <RailButton icon="lock-closed-outline" label="قفل البرنامج" collapsed={collapsed} keycap="Ctrl+L" onPress={onLock} />
        <RailButton icon={collapsed ? "chevron-back" : "chevron-forward"} label={collapsed ? "فتح الشريط" : "طي الشريط"} collapsed={collapsed} keycap="Ctrl+B" onPress={onToggle} />
      </View>
    </View>
  );
}
