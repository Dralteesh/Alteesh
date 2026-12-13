import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { BIcon } from "@/components/bento/BIcon";
import type { BentoIconName } from "@/components/bento/icons";
import { BBtn, BGrid, BHeadLink, BListCard, BListRow, BSectionTitle, BSub, BTile } from "@/components/bento/kit";
import { Sheet } from "@/components/ui/Sheet";
import type { Tool } from "@/components/ui/ToolsSheet";
import { Text } from "@/components/ui/Text";
import { B, BS, toneAt } from "@/design/bento";
import { useRecents } from "@/store/useRecents";

const ICONS: Record<string, BentoIconName> = {
  today: "chair", followups: "bell", waitlist: "calendar-plus", search: "search", dailyclose: "lock",
  expenses: "wallet", installments: "coins-calendar", invoices: "receipt", profit: "growth", reports: "report",
  insights: "pie", inventory: "basket", prices: "tag", drugs: "pills", sterilization: "autoclave", lab: "implant",
  templates: "docs", procedures: "tools", linkpay: "pay-link", linkappt: "appt-link", clinicsettings: "gear",
};
const iconOf = (id: string): BentoIconName => ICONS[id] ?? "tooth";

type Props = {
  visible: boolean;
  onClose: () => void;
  tools: Tool[];
  defaultIds: string[];
  saved: string[] | null;
  onSave: (ids: string[] | null) => void;
};

/** درج أدوات العيادة بشكل bento، مع التعديل (ترتيب/إزالة/إضافة/استعادة) */
export function ToolsSheetBento({ visible, onClose, tools, defaultIds, saved, onSave }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const known = new Set(tools.map((t) => t.id));
  const ids = [...new Set(saved && Array.isArray(saved) ? saved.filter((i) => known.has(i)) : defaultIds)].filter((i) => known.has(i));
  const shown = ids.map((id) => tools.find((t) => t.id === id)!);
  const available = tools.filter((t) => !ids.includes(t.id));
  const groups = [...new Set(tools.map((t) => t.group ?? ""))]
    .map((title) => ({ title, items: shown.filter((t) => (t.group ?? "") === title) }))
    .filter((g) => g.items.length > 0);

  const close = () => {
    setEditing(false);
    onClose();
  };
  const open = (t: Tool) => {
    close();
    useRecents.getState().push({ href: t.path, title: t.label, icon: t.icon });
    router.push((t.params ? { pathname: t.path, params: t.params } : t.path) as never);
  };
  const move = (i: number, d: -1 | 1) => {
    const next = [...ids];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onSave(next);
  };

  return (
    <Sheet visible={visible} onClose={close}>
      <View style={{ gap: BS.gap, paddingBottom: BS.gap }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: B.head, borderRadius: BS.r.tile, paddingHorizontal: BS.pad, paddingVertical: BS.gap }}>
          <Text w="bold" style={{ fontSize: 20, color: B.onNavy, flexShrink: 1 }}>
            {editing ? "تعديل الأدوات" : "أدوات العيادة"}
          </Text>
          <BHeadLink label={editing ? "تم" : "تعديل"} onPress={() => setEditing((e) => !e)} />
        </View>

        {!editing ? (
          shown.length === 0 ? (
            <BSub>لا أدوات ظاهرة. اضغط «تعديل» لإضافتها.</BSub>
          ) : (
            groups.map((g) => (
              <View key={g.title || "all"} style={{ gap: BS.gap }}>
                {g.title ? <BSectionTitle title={g.title} /> : null}
                <BGrid>
                  {g.items.map((t, i) => (
                    <BTile key={t.id} span={2} tone={toneAt(i)} minH={88} onPress={() => open(t)} accessibilityLabel={t.label}>
                      <BIcon name={iconOf(t.id)} size={BS.icon.md} />
                      <Text w="bold" numberOfLines={2} style={{ fontSize: 12, lineHeight: 18, color: B.muted }}>
                        {t.label}
                      </Text>
                    </BTile>
                  ))}
                </BGrid>
              </View>
            ))
          )
        ) : (
          <>
            {shown.length > 0 ? (
              <BListCard>
                {shown.map((t, i) => (
                  <BListRow
                    key={t.id}
                    title={t.label}
                    last={i === shown.length - 1}
                    trailing={
                      <View style={{ flexDirection: "row" }}>
                        <BBtn icon="chevron-up" variant="text" flex={false} disabled={i === 0} onPress={() => move(i, -1)} accessibilityLabel="أعلى" />
                        <BBtn icon="chevron-down" variant="text" flex={false} disabled={i === shown.length - 1} onPress={() => move(i, 1)} accessibilityLabel="أسفل" />
                        <BBtn icon="remove" variant="bad" flex={false} onPress={() => onSave(ids.filter((x) => x !== t.id))} accessibilityLabel="إزالة" />
                      </View>
                    }
                  />
                ))}
              </BListCard>
            ) : null}
            {available.length > 0 ? (
              <BListCard title="متاحة للإضافة" tone="beige">
                {available.map((t, i) => (
                  <BListRow
                    key={t.id}
                    title={t.label}
                    last={i === available.length - 1}
                    trailing={<BBtn icon="add" variant="good" flex={false} onPress={() => onSave([...ids, t.id])} accessibilityLabel="إضافة" />}
                  />
                ))}
              </BListCard>
            ) : null}
            <BBtn label="استعادة الافتراضي" icon="refresh" variant="outline" flex={false} onPress={() => onSave(null)} />
          </>
        )}
      </View>
    </Sheet>
  );
}
