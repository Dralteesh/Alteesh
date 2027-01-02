import { useState, useEffect } from "react";
import { DateField } from "@/components/ui/pickers";
import { MoneyField, useMoneyInput } from "@/components/ui/MoneyField";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { toISO } from "@/lib/common/dates";
import { useClinic } from "@/store/clinic/useClinic";
import { payBlockReason } from "@/lib/treatment/planConsent";
import { notify } from "./notify";

export function PlanPaySheet({ planId, patientId, onClose }: { planId: string | null; patientId: string; onClose: () => void }) {
  const addPayment = useClinic((s) => s.addPayment);
  const [payDate, setPayDate] = useState(toISO(new Date()));
  const [payNote, setPayNote] = useState("");
  const pm = useMoneyInput();
  useEffect(() => {
    if (planId) {
      setPayDate(toISO(new Date()));
      setPayNote("");
      pm.reset();
    }
  }, [planId]);

  const savePayment = () => {
    if (!planId) return;
    const block = payBlockReason(planId);
    if (block) return notify(block);
    const r = pm.result();
    if (!r) return notify("المبلغ مطلوب (وسعر الدولار إن كان بالدولار).");
    addPayment({ patientId, date: payDate, amount: r.amount, foreign: r.foreign, note: payNote.trim() || undefined, planId });
    onClose();
  };

  return (
    <Sheet visible={!!planId} onClose={onClose} title="دفعة لهذه الخطة">
      <MoneyField label="المبلغ" m={pm} autoFocus />
      <DateField label="تاريخ الدفعة" value={payDate} onChange={(v) => v && setPayDate(v)} />
      <Field label="ملاحظة" value={payNote} onChangeText={setPayNote} />
      <Button label="حفظ الدفعة" icon="checkmark" type="private" onPress={savePayment} />
    </Sheet>
  );
}
