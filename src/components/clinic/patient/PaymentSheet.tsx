import { useEffect, useState } from "react";
import { useInstallmentAsk } from "@/hooks/money/useInstallmentAsk";
import { toast } from "@/store/ui/useToast";
import { MoneyField, useMoneyInput } from "@/components/ui/MoneyField";
import { DateField } from "@/components/ui/pickers";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { pickPhoto, savePhoto } from "@/lib/patients/patientPhotos";
import { Alert, View } from "react-native";
import { shareReceipt } from "@/lib/documents/receipt";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { toISO } from "@/lib/common/dates";
import { useClinic } from "@/store/clinic/useClinic";

type Props = { patientId: string; visible: boolean; onClose: () => void; amount?: number; note?: string };

/** نافذة تسجيل دفعة. تملك حالة النموذج كاملة */
export function PaymentSheet({ patientId, visible, onClose, amount, note }: Props) {
  const addPayment = useClinic((s) => s.addPayment);
  const [pDate, setPDate] = useState(toISO(new Date()));
  const pMoney = useMoneyInput();
  const [pNote, setPNote] = useState("");

  const [pending, setPending] = useState(false);
  const [receipt, setReceipt] = useState<{ uri: string; width: number; height: number; temp: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [withReceipt, setWithReceipt] = useState(false);

  const askInstallment = useInstallmentAsk();
  // قادم من فاتورة: يُملأ المبلغ والملاحظة ويمكن تعديلهما
  useEffect(() => {
    if (!visible || !amount) return;
    pMoney.setCur("base");
    pMoney.setText(String(amount));
    setPNote(note ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const attach = async (source: "camera" | "library") => {
    const r = await pickPhoto(source);
    if (r && "error" in r) toast(r.error, "warn");
    else if (r) setReceipt(r);
  };

  const savePayment = async () => {
    if (busy) return;
    const m = pMoney.result();
    if (!m) {
      toast(pMoney.cur === "usd" ? "اكتب مبلغًا وسعر الدولار." : "اكتب مبلغًا أكبر من صفر.", "warn");
      return;
    }
    setBusy(true);
    let receiptId: string | undefined;
    if (receipt) {
      try {
        receiptId = (await savePhoto(receipt, { patientId, kind: "other", takenAt: pDate, caption: "إيصال دفعة" })).id;
      } catch (e) {
        setBusy(false);
        toast(e instanceof Error ? e.message : "تعذّر حفظ الإيصال.", "warn");
        return;
      }
    }
    const commit = (planId?: string) => {
      addPayment({ patientId, date: pDate, amount: m.amount, foreign: m.foreign, note: pNote.trim() || undefined, status: pending ? "pending" : undefined, receiptId, planId });
      if (withReceipt && !pending) {
        const id = useClinic.getState().payments[0]?.id;
        if (id) shareReceipt(id).then((err) => err && Alert.alert("PDF", err));
      }
      setWithReceipt(false);
      setPending(false);
      setReceipt(null);
      pMoney.reset();
      setPNote("");
    };
    setBusy(false);
    onClose();
    // الدفعة «بانتظار التأكيد» لا تسدّد قسطًا
    if (pending) commit();
    else askInstallment(patientId, m.amount, commit, pDate);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="تسجيل دفعة">
      <DateField label="التاريخ" value={pDate} onChange={(v) => v && setPDate(v)} />
      <MoneyField label="المبلغ" m={pMoney} autoFocus />
      <Field label="ملاحظة" value={pNote} onChangeText={setPNote} placeholder="مثال: دفعة أولى" />
      <View className="flex-row flex-wrap gap-2 mb-3">
        <Chip label="بانتظار التأكيد" selected={pending} onPress={() => setPending((v) => !v)} />
        <Chip label={receipt ? "✓ إيصال" : "صوّر الإيصال"} selected={!!receipt} onPress={() => attach("camera")} />
        <Chip label="إيصال من المعرض" onPress={() => attach("library")} />
      </View>
      {pending ? null : (
        <View className="flex-row mb-3">
          <Chip label="إرسال إيصال PDF بعد الحفظ" icon={withReceipt ? "checkmark" : "share-outline"} selected={withReceipt} onPress={() => setWithReceipt((v) => !v)} />
        </View>
      )}
      <Button label="حفظ الدفعة" icon="checkmark" type="private" onPress={savePayment} />
    </Sheet>
  );
}
