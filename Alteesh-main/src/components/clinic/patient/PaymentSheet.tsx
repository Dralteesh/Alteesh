import { useState } from "react";
import { toast } from "@/store/useToast";
import { MoneyField, useMoneyInput } from "@/components/MoneyField";
import { DateField } from "@/components/pickers";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { toISO } from "@/lib/dates";
import { useClinic } from "@/store/useClinic";

type Props = { patientId: string; visible: boolean; onClose: () => void };

/** نافذة تسجيل دفعة. تملك حالة النموذج كاملة */
export function PaymentSheet({ patientId, visible, onClose }: Props) {
  const addPayment = useClinic((s) => s.addPayment);
  const [pDate, setPDate] = useState(toISO(new Date()));
  const pMoney = useMoneyInput();
  const [pNote, setPNote] = useState("");

  const savePayment = () => {
    const m = pMoney.result();
    if (!m) {
      toast(pMoney.cur === "usd" ? "اكتب مبلغًا وسعر الدولار." : "اكتب مبلغًا أكبر من صفر.", "warn");
      return;
    }
    addPayment({ patientId, date: pDate, amount: m.amount, foreign: m.foreign, note: pNote.trim() || undefined });
    onClose();
    pMoney.reset();
    setPNote("");
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="تسجيل دفعة">
      <DateField label="التاريخ" value={pDate} onChange={(v) => v && setPDate(v)} />
      <MoneyField label="المبلغ" m={pMoney} autoFocus />
      <Field label="ملاحظة" value={pNote} onChangeText={setPNote} placeholder="مثال: دفعة أولى" />
      <Button label="حفظ الدفعة" icon="checkmark" type="private" onPress={savePayment} />
    </Sheet>
  );
}
