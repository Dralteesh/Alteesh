import { useState, useEffect } from "react";
import { View } from "react-native";
import { MoneyField, useMoneyInput } from "@/components/ui/MoneyField";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { TYPE_META } from "@/constants/shiftTypes";
import { toISO } from "@/lib/common/dates";
import { EXPENSE_CATEGORIES } from "@/constants/clinic";
import { useClinic } from "@/store/clinic/useClinic";
import { type ExpenseCategory } from "@/types";
import { notify } from "./notify";

export function ExpenseSheet({ planId, onClose }: { planId: string | null; onClose: () => void }) {
  const addExpense = useClinic((s) => s.addExpense);
  const [expCat, setExpCat] = useState<ExpenseCategory>("lab");
  const [expNote, setExpNote] = useState("");
  const em = useMoneyInput();
  const green = TYPE_META.private.hex;
  useEffect(() => {
    if (planId) {
      em.reset();
      setExpNote("");
      setExpCat("lab");
    }
  }, [planId]);

  const saveExpense = () => {
    if (!planId) return;
    const r = em.result();
    if (!r) return notify("المبلغ مطلوب (وسعر الدولار إن كان بالدولار).");
    addExpense({ date: toISO(new Date()), category: expCat, amount: r.amount, foreign: r.foreign, note: expNote.trim() || undefined, planId });
    onClose();
  };

  return (
    <Sheet visible={!!planId} onClose={onClose} title="مصروف على هذه الخطة">
      <FieldRow label="النوع">
        <View className="flex-row flex-wrap gap-2">
          {(Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((k) => (
            <Chip key={k} label={EXPENSE_CATEGORIES[k]} selected={expCat === k} color={green} onPress={() => setExpCat(k)} />
          ))}
        </View>
      </FieldRow>
      <MoneyField label="المبلغ" m={em} />
      <Field label="ملاحظة" value={expNote} onChangeText={setExpNote} placeholder="مثال: أجرة مخبر تاج" />
      <Button label="حفظ المصروف" icon="checkmark" type="private" onPress={saveExpense} />
    </Sheet>
  );
}
