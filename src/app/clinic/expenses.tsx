import { useClinicBento } from "@/hooks/useBento";
import { ExpensesBento } from "@/components/bento/screens/ExpensesBento";
import { toast } from "@/store/useToast";
import { deleteWithUndo } from "@/lib/undoDelete";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { ExpensesTable } from "@/components/clinic/tables/ExpensesTable";
import { useWideTable } from "@/hooks/useWideTable";
import { Ionicons } from "@expo/vector-icons";
import { MoneyField, useMoneyInput } from "@/components/MoneyField";
import { DateField } from "@/components/pickers";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip, Segmented } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Fab } from "@/components/ui/Fab";
import { Field, FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { EXPENSE_CATEGORIES } from "@/constants/clinic";
import { TYPE_META } from "@/constants/shiftTypes";
import { useTheme } from "@/hooks/useTheme";
import { fmtDateShort, todayISO } from "@/lib/dates";
import { foreignLabel } from "@/lib/currency";
import { fmtMoney } from "@/lib/format";
import { periodRange, type Period } from "@/lib/reports";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import type { ExpenseCategory } from "@/types";
import { useRole, withAccess } from "@/hooks/useRole";

const PERIODS: { value: Period; label: string }[] = [
  { value: "week", label: "الأسبوع" },
  { value: "month", label: "الشهر" },
  { value: "year", label: "السنة" },
];

/** مصاريف العيادة: تُطرح من المقبوض لإظهار الربح الصافي في التقارير */
function ExpensesClassic() {
  useTheme();
  const currency = useSettings((s) => s.currency);
  const { can } = useRole();
  const canWrite = can("clinic_expenses", true);
  const expenses = useClinic((s) => s.expenses);
  const addExpense = useClinic((s) => s.addExpense);
  const removeExpense = useClinic((s) => s.removeExpense);
  const green = TYPE_META.private.hex;

  const [period, setPeriod] = useState<Period>("month");
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState<ExpenseCategory>("materials");
  const money = useMoneyInput();
  const [note, setNote] = useState("");

  const range = periodRange(period);
  const list = useMemo(
    () => expenses.filter((x) => x.date >= range.from && x.date <= range.to).sort((a, b) => (a.date < b.date ? 1 : -1)),
    [expenses, range.from, range.to],
  );
  const total = list.reduce((a, x) => a + x.amount, 0);
  const asTable = useWideTable();
  const askRemove = (x: { id: string }) => deleteWithUndo(useClinic, "expenses", x.id, () => removeExpense(x.id), "حُذف المصروف");

  const save = () => {
    const m = money.result();
    if (!m) return toast(money.cur === "usd" ? "اكتب مبلغًا صحيحًا وسعر الدولار" : "اكتب مبلغًا صحيحًا", "warn");
    addExpense({ date, category, amount: m.amount, foreign: m.foreign, note: note.trim() || undefined });
    setOpen(false);
  };

  return (
    <Screen
      title="المصاريف"
      subtitle={`${range.from} → ${range.to}`}
      back
      overlay={
        canWrite ? (
        <Fab
          bottom={20}
          color={green}
          onPress={() => {
            setDate(todayISO());
            money.reset();
            setNote("");
            setOpen(true);
          }}
        />
        ) : undefined
      }
    >
      <Segmented value={period} onChange={setPeriod} options={PERIODS} />
      <View className="rounded-2xl p-4 mt-4 mb-3" style={{ backgroundColor: Clr.warnBg }}>
        <Text className="text-sm" style={{ color: Clr.warnInk }}>
          إجمالي المصاريف
        </Text>
        <Text w="bold" className="text-2xl" style={{ color: Clr.warnInk }}>
          {fmtMoney(total, currency)}
        </Text>
      </View>

      {list.length === 0 ? (
        <EmptyState icon="wallet-outline" title="لا مصاريف" hint={canWrite ? "اضغط + لتسجيل مصروف" : undefined} />
      ) : asTable ? (
        <ExpensesTable rows={list} currency={currency} canWrite={canWrite} onRemove={askRemove} />
      ) : (
        list.map((x) => (
          <Card key={x.id} className="mb-2.5">
            <View className="flex-row items-center justify-between">
              <View className="flex-1">
                <Text w="semi">{EXPENSE_CATEGORIES[x.category]}</Text>
                <Text className="text-xs text-muted">
                  {fmtDateShort(x.date)}
                  {x.foreign ? ` • ${foreignLabel(x.foreign)}` : ""}
                  {x.note ? ` • ${x.note}` : ""}
                </Text>
              </View>
              <Text w="bold" className="me-3" style={{ fontVariant: ["tabular-nums"] }}>
                {fmtMoney(x.amount, currency)}
              </Text>
              {canWrite ? (
              <Pressable
                hitSlop={10}
                onPress={() =>
                  deleteWithUndo(useClinic, "expenses", x.id, () => removeExpense(x.id), "حُذف المصروف")
                }
              >
                <Ionicons name="trash-outline" size={18} color={Clr.bad} />
              </Pressable>
              ) : null}
            </View>
          </Card>
        ))
      )}

      <Sheet visible={open} onClose={() => setOpen(false)} title="مصروف جديد">
        <DateField label="التاريخ" value={date} onChange={(v) => v && setDate(v)} />
        <FieldRow label="الفئة">
          <View className="flex-row flex-wrap gap-2">
            {(Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((k) => (
              <Chip key={k} label={EXPENSE_CATEGORIES[k]} selected={category === k} color={green} onPress={() => setCategory(k)} />
            ))}
          </View>
        </FieldRow>
        <MoneyField label="المبلغ" m={money} />
        <Field label="ملاحظة (اختياري)" value={note} onChangeText={setNote} />
        <Button label="حفظ" icon="checkmark" type="private" onPress={save} />
      </Sheet>
    </Screen>
  );
}

/** يختار النسخة حسب «شكل شاشات العيادة» في الإعدادات */
function ExpensesScreen() {
  return useClinicBento() ? <ExpensesBento /> : <ExpensesClassic />;
}

export default withAccess(ExpensesScreen, "clinic_expenses");
