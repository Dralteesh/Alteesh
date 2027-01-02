import { useMemo, useState } from "react";
import { FlatList, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MoneyField, useMoneyInput } from "@/components/ui/MoneyField";
import { DateField } from "@/components/ui/pickers";
import { BBig, BChip, BChipRow, BEmpty, BGrid, BListRow, BScreen, BTile, BTileHead, BSearch, bMatch } from "@/components/bento/kit";
import type { BentoIconName } from "@/components/bento/icons";
import { cardRowStyle } from "@/components/bento/screens/shared";
import { ExpensesTable } from "@/components/clinic/tables/ExpensesTable";
import { useWideTable } from "@/hooks/ui/useWideTable";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Pressable } from "@/components/ui/Press";
import { Sheet } from "@/components/ui/Sheet";
import { EXPENSE_CATEGORIES } from "@/constants/clinic";
import { B, BS } from "@/design/bento";
import { useRole } from "@/hooks/clinic/useRole";
import { useTheme } from "@/hooks/ui/useTheme";
import { foreignLabel } from "@/lib/money/currency";
import { fmtDateShort, todayISO } from "@/lib/common/dates";
import { fmtMoney } from "@/lib/common/format";
import { periodRange, type Period } from "@/lib/money/reports";
import { deleteWithUndo } from "@/lib/common/undoDelete";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";
import type { Expense, ExpenseCategory } from "@/types";

const PERIODS: { value: Period; label: string; stat: string }[] = [
  { value: "week", label: "الأسبوع", stat: "هذا الأسبوع" },
  { value: "month", label: "الشهر", stat: "هذا الشهر" },
  { value: "year", label: "السنة", stat: "هذه السنة" },
];

/** أيقونة كل فئة مصروف */
const CAT_ICON: Record<ExpenseCategory, BentoIconName> = {
  rent: "coins-calendar",
  materials: "basket",
  lab: "tools",
  salary: "hand-coins",
  utilities: "receipt",
  maintenance: "gear",
  other: "tag",
};

/** مصاريف العيادة بشكل bento: ترويسة بأرقام، أعلى فئتين، قائمة بطاقة واحدة، وزر «+ مصروف جديد» */
export function ExpensesBento() {
  useTheme();
  const currency = useSettings((s) => s.currency);
  const { can } = useRole();
  const canWrite = can("clinic_expenses", true);
  const expenses = useClinic((s) => s.expenses);
  const addExpense = useClinic((s) => s.addExpense);
  const removeExpense = useClinic((s) => s.removeExpense);

  const [period, setPeriod] = useState<Period>("month");
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState<ExpenseCategory>("materials");
  const money = useMoneyInput();
  const [note, setNote] = useState("");

  const range = periodRange(period);
  const [q, setQ] = useState("");
  const listAll = useMemo(
    () => expenses.filter((x) => x.date >= range.from && x.date <= range.to).sort((a, b) => (a.date < b.date ? 1 : -1)),
    [expenses, range.from, range.to],
  );
  const list = listAll.filter((x) => bMatch(q, EXPENSE_CATEGORIES[x.category], x.note, x.date, x.amount));
  const total = useMemo(() => listAll.reduce((a, x) => a + x.amount, 0), [listAll]);

  /** أعلى فئتين إنفاقًا في الفترة */
  const topCats = useMemo(() => {
    const m = new Map<ExpenseCategory, number>();
    for (const x of listAll) m.set(x.category, (m.get(x.category) ?? 0) + x.amount);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
  }, [listAll]);

  const openNew = () => {
    setDate(todayISO());
    money.reset();
    setNote("");
    setOpen(true);
  };

  const save = () => {
    const m = money.result();
    if (!m) return toast(money.cur === "usd" ? "اكتب مبلغًا صحيحًا وسعر الدولار" : "اكتب مبلغًا صحيحًا", "warn");
    addExpense({ date, category, amount: m.amount, foreign: m.foreign, note: note.trim() || undefined });
    setOpen(false);
  };

  const asTable = useWideTable();
  const askRemove = (x: { id: string }) => deleteWithUndo(useClinic, "expenses", x.id, () => removeExpense(x.id), "حُذف المصروف");

  const statLabel = PERIODS.find((p) => p.value === period)?.stat ?? "";

  const header = (
    <View style={{ gap: BS.gapLg, marginBottom: BS.gapLg }}>
      <BChipRow>
        {PERIODS.map((p) => (
          <BChip key={p.value} label={p.label} selected={period === p.value} onPress={() => setPeriod(p.value)} />
        ))}
      </BChipRow>
      {topCats.length > 0 ? (
        <BGrid>
          {topCats.map(([k, v], i) => (
            <BTile key={k} tone="money" span={topCats.length === 1 ? 6 : 3}>
              <BTileHead label={EXPENSE_CATEGORIES[k]} icon={CAT_ICON[k]} tone="money" />
              <BBig size={24} tone="money">
                {fmtMoney(v, currency)}
              </BBig>
            </BTile>
          ))}
        </BGrid>
      ) : null}
    </View>
  );

  const renderItem = ({ item, index }: { item: Expense; index: number }) => (
    <View style={cardRowStyle(index, list.length)}>
      <BListRow
        title={EXPENSE_CATEGORIES[item.category]}
        sub={`${fmtDateShort(item.date)}${item.foreign ? ` • ${foreignLabel(item.foreign)}` : ""}${item.note ? ` • ${item.note}` : ""}`}
        value={fmtMoney(item.amount, currency)}
        last={index === list.length - 1}
        trailing={
          canWrite ? (
            <Pressable
              onPress={() => askRemove(item)}
              accessibilityLabel="حذف المصروف"
              style={{ minWidth: BS.touch, minHeight: BS.touch, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="trash-outline" size={18} color={B.badInk} />
            </Pressable>
          ) : undefined
        }
      />
    </View>
  );

  return (
    <BScreen
      title="المصاريف"
      subtitle={`${range.from} → ${range.to}`}
      back
      scroll={false}
      stickyHeader={<BSearch value={q} onChange={setQ} />}
      hero={{ label: statLabel, value: fmtMoney(total, currency) }}
      stats={[
        { label: "عدد المصاريف", value: list.length },
      ]}
      cta={canWrite ? { label: "+ مصروف جديد", onPress: openNew } : undefined}
      overlay={
        <Sheet visible={open} onClose={() => setOpen(false)} title="مصروف جديد">
          <DateField label="التاريخ" value={date} onChange={(v) => v && setDate(v)} />
          <FieldRow label="الفئة">
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {(Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((k) => (
                <Chip key={k} label={EXPENSE_CATEGORIES[k]} selected={category === k} onPress={() => setCategory(k)} />
              ))}
            </View>
          </FieldRow>
          <MoneyField label="المبلغ" m={money} />
          <Field label="ملاحظة (اختياري)" value={note} onChangeText={setNote} />
          <Button label="حفظ" icon="checkmark" onPress={save} />
        </Sheet>
      }
    >
      {asTable && list.length > 0 ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
          {header}
          <ExpensesTable rows={list} currency={currency} canWrite={canWrite} onRemove={askRemove} />
        </ScrollView>
      ) : (
      <FlatList
        data={list}
        keyExtractor={(x) => x.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={q ? <BEmpty title="لا نتائج" /> : <BEmpty icon="wallet" title="لا مصاريف" hint={canWrite ? "اضغط «+ مصروف جديد» لتسجيل مصروف" : undefined} />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 16 }}
      />
      )}
    </BScreen>
  );
}
