import { parseAmount, toWesternDigits } from "@/lib/common/format";
import { todayISO, fmtDateShort, toISO } from "@/lib/common/dates";
import { useMemo, useState } from "react";
import { Alert, FlatList, ScrollView, View } from "react-native";
import { BBig, BBtn, BChip, BChipRow, BEmpty, BGrid, BListCard, BListRow, BScreen, BSectionTitle, BTile, BTileHead, type BPillTone, BSearch, bMatch } from "@/components/bento/kit";
import { cardRowStyle } from "@/components/bento/screens/shared";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { B } from "@/design/bento";
import { useRole } from "@/hooks/clinic/useRole";
import { useWideTable } from "@/hooks/ui/useWideTable";
import { InventoryTable } from "@/components/clinic/tables/InventoryTable";
import { useTheme } from "@/hooks/ui/useTheme";
import { parseNum } from "@/lib/rx/dosage";
import { fmtMoney } from "@/lib/common/format";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";
import type { InventoryItem, StockMoveKind } from "@/types";

const KINDS: { v: StockMoveKind; label: string }[] = [
  { v: "in", label: "وارد" },
  { v: "out", label: "صرف" },
  { v: "adjust", label: "جرد (ضبط الكمية)" },
];
const KIND_LABEL: Record<StockMoveKind, string> = { in: "وارد", out: "صرف", adjust: "جرد" };

const stateOf = (i: InventoryItem): { label: string; tone: BPillTone } =>
  i.quantity <= 0 ? { label: "نفد", tone: "bad" } : i.quantity <= i.minQuantity ? { label: "منخفض", tone: "warn" } : { label: "متوفر", tone: "good" };

/** المخزون بشكل bento: أرقام النقص وحركات اليوم وقيمة المخزون، قائمة المواد، وآخر الحركات */
export function InventoryBento() {
  useTheme();
  const asTable = useWideTable();
  const rw = useRole().can("clinic_inventory", true);
  const inventory = useClinic((s) => s.inventory);
  const moves = useClinic((s) => s.stockMoves);
  const addItem = useClinic((s) => s.addInventoryItem);
  const updateItem = useClinic((s) => s.updateInventoryItem);
  const removeItem = useClinic((s) => s.removeInventoryItem);
  const moveStock = useClinic((s) => s.moveStock);
  const currency = useSettings((s) => s.currency);

  // إضافة/تعديل مادة
  const [itemSheet, setItemSheet] = useState<{ open: boolean; item?: InventoryItem }>({ open: false });
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("قطعة");
  const [qty, setQty] = useState("0");
  const [min, setMin] = useState("5");
  const [cost, setCost] = useState("");

  // حركة مخزون
  const [move, setMove] = useState<InventoryItem | null>(null);
  const [kind, setKind] = useState<StockMoveKind>("out");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [paidPrice, setPaidPrice] = useState("");
  const canExpense = useRole().can("clinic_expenses", true);

  const openItem = (i?: InventoryItem) => {
    if (!rw) return;
    setName(i?.name ?? "");
    setUnit(i?.unit ?? "قطعة");
    setQty(String(i?.quantity ?? 0));
    setMin(String(i?.minQuantity ?? 5));
    setCost(i?.unitCost ? String(i.unitCost) : "");
    setItemSheet({ open: true, item: i });
  };

  const saveItem = () => {
    if (!name.trim()) return toast("اسم المادة مطلوب", "warn");
    const base = {
      name: name.trim(),
      unit: unit.trim() || "قطعة",
      minQuantity: Math.max(0, parseNum(min) ?? 0),
      unitCost: parseAmount(cost),
    };
    if (itemSheet.item) updateItem(itemSheet.item.id, base);
    else addItem({ ...base, quantity: Math.max(0, parseNum(qty) ?? 0) });
    setItemSheet({ open: false });
  };

  const saveMove = () => {
    const q = parseNum(amount);
    if (!move || q === undefined || q < 0) return toast("اكتب كمية صحيحة", "warn");
    moveStock(move.id, kind, q, note.trim() || undefined);
    const spent = kind === "in" && canExpense && q > 0 ? parseAmount(toWesternDigits(paidPrice)) : 0;
    if (spent > 0) {
      useClinic.getState().addExpense({ date: todayISO(), category: "materials", amount: spent, note: `شراء ${move.name} (${q} ${move.unit})` });
      toast("سُجّل المبلغ في المصاريف");
    }
    setPaidPrice("");
    setMove(null);
  };

  const [onlyLow, setOnlyLow] = useState(false);
  const low = useMemo(() => inventory.filter((i) => i.active && i.quantity <= i.minQuantity), [inventory]);
  // الأولوية: ما يحتاج تزويدًا أولًا ثم الاسم؛ والمعطَّل في الآخر
  const [q, setQ] = useState("");
  const shownItemsAll = useMemo(
    () =>
      [...inventory]
        .filter((i) => !onlyLow || (i.active && i.quantity <= i.minQuantity))
        .sort((a, b) => {
          const la = a.active && a.quantity <= a.minQuantity ? 0 : 1;
          const lb = b.active && b.quantity <= b.minQuantity ? 0 : 1;
          return la - lb || Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, "ar");
        }),
    [inventory, onlyLow],
  );
  const shownItems = shownItemsAll.filter((x) => bMatch(q, x.name, x.unit));
  const value = useMemo(() => inventory.reduce((a, i) => a + i.quantity * i.unitCost, 0), [inventory]);
  const todayMoves = useMemo(() => {
    const t = new Date().toDateString();
    return moves.filter((m) => new Date(m.createdAt).toDateString() === t).length;
  }, [moves]);
  const nameOf = (id: string) => inventory.find((i) => i.id === id);

  const header = (
    <View style={{ gap: 10, marginBottom: 10 }}>
      <BGrid>
        <BTile tone="beige" span={3}>
          <BTileHead label="قاربت على النفاد" icon="basket" tone="beige" />
          <BBig size={24} tone="beige">
            {low.length} صنف
          </BBig>
        </BTile>
        <BTile tone="light" span={3}>
          <BTileHead label="حركات اليوم" icon="bell" />
          <BBig size={24}>{todayMoves}</BBig>
        </BTile>
        <BTile tone="blue" span={6}>
          <BTileHead label="قيمة المخزون" icon="bars-dollar" tone="blue" />
          <BBig size={22} tone="blue">
            {fmtMoney(value, currency)}
          </BBig>
        </BTile>
      </BGrid>
      {inventory.length > 0 ? (
        <BChipRow>
          <BChip label="الكل" selected={!onlyLow} onPress={() => setOnlyLow(false)} />
          <BChip label={`تحتاج تزويدًا (${low.length})`} selected={onlyLow} onPress={() => setOnlyLow(true)} />
        </BChipRow>
      ) : null}
    </View>
  );

  const footer =
    moves.length > 0 ? (
      <View style={{ gap: 6, marginTop: 10 }}>
        <BSectionTitle title="آخر الحركات" />
        <BListCard>
          {moves.slice(0, 20).map((m, k, arr) => (
            <BListRow
              key={m.id}
              title={nameOf(m.itemId)?.name ?? "مادة محذوفة"}
              sub={`${fmtDateShort(toISO(new Date(m.createdAt)))}${m.note ? ` • ${m.note}` : ""}`}
              value={`${KIND_LABEL[m.kind]} ${m.quantity} ← ${m.after}`}
              last={k === arr.length - 1}
            />
          ))}
        </BListCard>
      </View>
    ) : null;

  const sheets = (
    <>
      <Sheet visible={itemSheet.open} onClose={() => setItemSheet({ open: false })} title={itemSheet.item ? "تعديل مادة" : "مادة جديدة"}>
        <Field label="اسم المادة" value={name} onChangeText={setName} />
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Field label="الوحدة" value={unit} onChangeText={setUnit} />
          </View>
          {!itemSheet.item ? (
            <View style={{ flex: 1 }}>
              <Field label="الكمية الحالية" value={qty} onChangeText={setQty} keyboardType="decimal-pad" />
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Field label="حد التنبيه" value={min} onChangeText={setMin} keyboardType="decimal-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={`تكلفة الوحدة (${currency})`} value={cost} onChangeText={setCost} keyboardType="decimal-pad" />
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button label="حفظ" icon="checkmark" onPress={saveItem} />
          </View>
          {itemSheet.item ? (
            <>
              <Button
                label={itemSheet.item.active ? "تعطيل" : "تفعيل"}
                variant="soft"
                onPress={() => {
                  updateItem(itemSheet.item!.id, { active: !itemSheet.item!.active });
                  setItemSheet({ open: false });
                }}
              />
              <Button
                label="حذف"
                variant="danger"
                icon="trash-outline"
                onPress={() =>
                  Alert.alert("حذف المادة", "ستُحذف المادة وسجل حركاتها نهائيًا.", [
                    { text: "إلغاء", style: "cancel" },
                    {
                      text: "حذف",
                      style: "destructive",
                      onPress: () => {
                        removeItem(itemSheet.item!.id);
                        setItemSheet({ open: false });
                      },
                    },
                  ])
                }
              />
            </>
          ) : null}
        </View>
      </Sheet>

      <Sheet visible={!!move} onClose={() => setMove(null)} title={move ? `حركة — ${move.name}` : ""}>
        {move ? (
          <>
            <Text style={{ fontSize: 14, color: B.muted, marginBottom: 8 }}>
              الكمية الحالية: {move.quantity} {move.unit}
            </Text>
            <FieldRow label="نوع الحركة">
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {KINDS.map((k) => (
                  <Chip key={k.v} label={k.label} selected={kind === k.v} onPress={() => setKind(k.v)} />
                ))}
              </View>
            </FieldRow>
            <Field label={kind === "adjust" ? "الكمية الفعلية بعد الجرد" : "الكمية"} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
            <Field label="ملاحظة" value={note} onChangeText={setNote} />
            {kind === "in" && canExpense ? (
              <Field label={`المبلغ المدفوع للكمية (${currency}) — اختياري`} value={paidPrice} onChangeText={setPaidPrice} keyboardType="decimal-pad" placeholder="اتركه فارغًا إن لم تُرد مصروفًا" />
            ) : null}
            <Button label="حفظ الحركة" icon="checkmark" onPress={saveMove} />
          </>
        ) : null}
      </Sheet>
    </>
  );

  return (
    <BScreen
      title="المخزون"
      subtitle={`${inventory.length} صنفًا`}
      back
      scroll={false}
      stickyHeader={<BSearch value={q} onChange={setQ} />}
      stats={[{ label: "أصناف", value: inventory.length }]}
      hero={{ label: "مواد تنقص", value: low.length }}
      cta={rw ? { label: "+ مادة جديدة", onPress: () => openItem() } : undefined}
      overlay={sheets}
    >
      {asTable && inventory.length > 0 && shownItems.length > 0 ? (
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 16 }}>
          {header}
          <InventoryTable
            rows={shownItems}
            currency={currency}
            canWrite={rw}
            onEdit={openItem}
            onMove={(i) => {
              setMove(i);
              setKind("out");
              setAmount("");
              setPaidPrice("");
              setNote("");
            }}
          />
          {footer}
        </ScrollView>
      ) : (
      <FlatList
        data={inventory.length === 0 ? [] : shownItems}
        keyExtractor={(i) => i.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 16 }}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={q ? <BEmpty title="لا نتائج" /> : 
          inventory.length === 0 ? (
            <BEmpty icon="basket" title="لا مواد" hint="أضف مادة (قفازات، حقن تخدير، حشوات...)" actionLabel={rw ? "إضافة مادة" : undefined} onAction={rw ? () => openItem() : undefined} />
          ) : (
            <BEmpty icon="check-gold" title="لا مواد تحتاج تزويدًا" actionLabel="عرض الكل" onAction={() => setOnlyLow(false)} />
          )
        }
        renderItem={({ item: i, index }) => {
          const st = stateOf(i);
          return (
            <View style={[cardRowStyle(index, shownItems.length), i.active ? null : { opacity: 0.5 }]}>
              <BListRow
                title={i.name}
                sub={`${i.unit} • الحد الأدنى ${i.minQuantity}`}
                value={String(i.quantity)}
                pill={st.label}
                pillTone={st.tone}
                onPress={rw ? () => openItem(i) : undefined}
                last={index === shownItems.length - 1}
                trailing={
                  rw ? (
                    <BBtn
                      icon="swap-vertical"
                      variant="soft"
                      flex={false}
                      accessibilityLabel={`حركة (وارد / صرف / جرد) — ${i.name}`}
                      onPress={() => {
                        setMove(i);
                        setKind("out");
                        setAmount("");
              setPaidPrice("");
                        setNote("");
                      }}
                    />
                  ) : undefined
                }
              />
            </View>
          );
        }}
      />
      )}
    </BScreen>
  );
}
