// جدول لويندوز: عناوين تُرتَّب بالضغط، تنقّل بـ↑↓، وEnter لفتح الصف. بلا DOM (react-native فقط).
// يُرسم داخل ScrollView الشاشة نفسها فلا تمرير متداخل؛ والصف المحدَّد يُمرَّر إلى الظهور بـscrollIntoView على الويب.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useScreenShortcuts } from "@/hooks/ui/useScreenShortcuts";
import type { ScreenShortcut } from "@/lib/desktop/desktopNav";
import { stepIndex } from "@/lib/desktop/listNav";
import { ariaSort, nextSort, sortRows, type SortDir, type SortState, type SortVal } from "@/lib/desktop/tableSort";

export type Column<T> = {
  key: string;
  title: string;
  /** نسبة العرض (افتراضي 1) */
  flex?: number;
  /** عرض ثابت بدل flex (للأزرار والأرقام) */
  width?: number;
  /** قيمة الفرز؛ بدونها لا يُرتَّب العمود */
  sort?: (row: T) => SortVal;
  /** أول اتجاه عند الضغط (الأرقام والتواريخ غالبًا desc) */
  firstDir?: SortDir;
  render: (row: T) => ReactNode;
};

type Props<T> = {
  rows: T[];
  rowKey: (row: T) => string;
  columns: Column<T>[];
  initialSort?: SortState;
  /** Enter على الصف المحدَّد */
  onOpen?: (row: T) => void;
  openLabel?: string;
  /** اختصارات إضافية تعمل والصف محدَّد (مثل Delete) */
  rowShortcuts?: (row: T) => ScreenShortcut[];
};

const ROW_H = 52;

export function DataTable<T>({ rows, rowKey, columns, initialSort = null, onOpen, openLabel = "فتح الصف المحدد", rowShortcuts }: Props<T>) {
  const [sort, setSort] = useState<SortState>(initialSort);
  const [selId, setSelId] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const rowRefs = useRef(new Map<string, unknown>());

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key);
    return col?.sort ? sortRows(rows, col.sort, sort) : rows.slice();
  }, [rows, columns, sort]);

  // صف محذوف أو غاب بالفرز/التصفية: لا يبقى محدَّدًا
  const cur = selId ? sorted.findIndex((r) => rowKey(r) === selId) : -1;
  useEffect(() => {
    if (selId && cur < 0) setSelId(null);
  }, [selId, cur]);

  const live = useRef({ sorted, cur });
  live.current = { sorted, cur };

  const reveal = (id: string) => {
    const el = rowRefs.current.get(id) as { scrollIntoView?: (o: object) => void } | undefined;
    el?.scrollIntoView?.({ block: "nearest" });
  };
  const move = useCallback(
    (delta: number) => {
      const { sorted: items, cur: at } = live.current;
      const i = stepIndex(items.length, at, delta);
      if (i < 0) return;
      const id = rowKey(items[i]);
      setSelId(id);
      reveal(id);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const selected = cur >= 0 ? sorted[cur] : undefined;
  useScreenShortcuts([
    { spec: "Down", label: "الصف التالي", run: () => move(1) },
    { spec: "Up", label: "الصف السابق", run: () => move(-1) },
    ...(onOpen && selected ? [{ spec: "Enter", label: openLabel, run: () => onOpen(selected) }] : []),
    ...(selected && rowShortcuts ? rowShortcuts(selected) : []),
  ]);

  const cell = (c: Column<T>) => (c.width ? { width: c.width } : { flex: c.flex ?? 1, minWidth: 0 });

  return (
    <View accessibilityRole={"table" as never} style={{ borderRadius: 16, backgroundColor: Clr.surface, borderWidth: 1, borderColor: Clr.line, overflow: "hidden" }}>
      <View accessibilityRole={"row" as never} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, height: 42, backgroundColor: Clr.bgSoft }}>
        {columns.map((c) => {
          const active = sort?.key === c.key;
          const inner = (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text w="semi" style={{ fontSize: 13, color: active ? Clr.ink : Clr.faint }}>
                {c.title}
              </Text>
              {c.sort ? <Ionicons name={active ? (sort?.dir === "asc" ? "arrow-up" : "arrow-down") : "swap-vertical"} size={13} color={active ? Clr.ink : Clr.faint} /> : null}
            </View>
          );
          return c.sort ? (
            <Pressable
              key={c.key}
              onPress={() => setSort((s) => nextSort(s, c.key, c.firstDir))}
              accessibilityRole="button"
              accessibilityLabel={`ترتيب حسب ${c.title}`}
              {...({ "aria-sort": ariaSort(sort, c.key) } as object)}
              style={cell(c)}
            >
              {inner}
            </Pressable>
          ) : (
            <View key={c.key} style={cell(c)}>
              {inner}
            </View>
          );
        })}
      </View>
      {sorted.map((r) => {
        const id = rowKey(r);
        const on = id === selId;
        return (
          <Pressable
            key={id}
            ref={(el) => {
              if (el) rowRefs.current.set(id, el);
              else rowRefs.current.delete(id);
            }}
            onPress={() => setSelId(id)}
            onHoverIn={() => setHover(id)}
            onHoverOut={() => setHover(null)}
            accessibilityRole={"row" as never}
            accessibilityState={{ selected: on }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              paddingHorizontal: 14,
              minHeight: ROW_H,
              borderTopWidth: 1,
              borderTopColor: Clr.line,
              backgroundColor: on ? Clr.accentBg : hover === id ? Clr.bgSoft : "transparent",
            }}
          >
            {columns.map((c) => (
              <View key={c.key} style={cell(c)}>
                {c.render(r)}
              </View>
            ))}
          </Pressable>
        );
      })}
    </View>
  );
}
