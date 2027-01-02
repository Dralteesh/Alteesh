import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { toast } from "@/store/ui/useToast";
import { TYPE_META } from "@/constants/shiftTypes";
import { DictateField } from "@/components/ui/DictateField";
import { MoneyField, useMoneyInput } from "@/components/ui/MoneyField";
import { DateField } from "@/components/ui/pickers";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { priceInBase } from "@/lib/money/currency";
import { toISO } from "@/lib/common/dates";
import { fmtMoney, isMoneyHidden } from "@/lib/common/format";
import { uid } from "@/lib/common/id";
import { applySessionTemplate, sanitizeSessionTemplates, sessionTemplateFrom } from "@/lib/treatment/templates";
import { actWithUndo } from "@/lib/common/undoDelete";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { useRole } from "@/hooks/clinic/useRole";

type Props = {
  patientId: string;
  visible: boolean;
  onClose: () => void;
  /** يُعبَّأ رقم السن عند تغيّر `n` (من لوحة السن) */
  prefill: { tooth: string; n: number };
};

/** نافذة تسجيل جلسة (مع دفعة اختيارية عند الجلسة). تملك حالة النموذج كاملة */
export function SessionSheet({ patientId, visible, onClose, prefill }: Props) {
  const procedures = useProcedures();
  const { can } = useRole();
  const noMoney = isMoneyHidden();
  const currency = useSettings((s) => s.currency);
  const usdRate = useSettings((s) => s.usdRate);
  const priceList = useExtras((s) => s.priceList);
  const addSession = useClinic((s) => s.addSession);
  const addPayment = useClinic((s) => s.addPayment);

  const [sDate, setSDate] = useState(toISO(new Date()));
  const [sProc, setSProc] = useState("");
  const [sTooth, setSTooth] = useState("");
  const sMoney = useMoneyInput();
  /** ما يدفعه المريض الآن عند الجلسة (اختياري): الباقي يُدفع لاحقًا على دفعات أو بنهاية العمل */
  const sPaid = useMoneyInput();
  const [sNotes, setSNotes] = useState("");
  const rawTpls = useSettings((s) => s.sessionTemplates);
  const updateSettings = useSettings((s) => s.update);
  const tpls = useMemo(() => sanitizeSessionTemplates(rawTpls), [rawTpls]);

  useEffect(() => {
    if (prefill.n > 0) setSTooth(prefill.tooth);
  }, [prefill.n]);

  /** اختيار إجراء: يعبّئ المبلغ من قائمة الأسعار إن وُجد (يبقى قابلًا للتعديل لكل مريض) */
  const pickProcedure = (name: string) => {
    setSProc(name);
    const item = priceList.find((x) => x.active && x.name.trim() === name.trim());
    if (!item) return;
    if (item.currency === "USD") {
      sMoney.setCur("usd");
      sMoney.setRateText(usdRate ? String(usdRate) : "");
      sMoney.setText(String(item.price));
    } else {
      const v = priceInBase(item, usdRate);
      sMoney.setCur("base");
      sMoney.setText(v === null ? "" : String(v));
    }
  };

  /** تطبيق قالب: يضع الإجراء (ومعه سعره من قائمة الأسعار) ويُضيف الملاحظات تحت ما كُتب */
  const applyTpl = (id: string) => {
    const t = tpls.find((x) => x.id === id);
    if (!t) return;
    const r = applySessionTemplate({ procedure: sProc, notes: sNotes }, t);
    if (r.procedure !== sProc) pickProcedure(r.procedure);
    setSNotes(r.notes);
  };

  /** حفظ الملاحظات الحالية قالبًا بضغطة واحدة؛ يُعاد تسميته من «قوالب الجلسات والوصفات» */
  const saveTpl = () => {
    const t = sessionTemplateFrom(uid(), sProc, sNotes, tpls);
    if (!t) {
      toast("اكتب ملاحظات أولًا ليُحفظ قالب.", "warn");
      return;
    }
    actWithUndo(
      `حُفظ القالب «${t.name}»`,
      () => updateSettings({ sessionTemplates: [...tpls, t] }),
      () => updateSettings({ sessionTemplates: sanitizeSessionTemplates(useSettings.getState().sessionTemplates).filter((x) => x.id !== t.id) }),
    );
  };

  const saveSession = () => {
    if (!sProc.trim()) {
      toast("اكتب الإجراء الذي تمّ.", "warn");
      return;
    }
    // المبلغ المطلوب من المريض يُسجَّل مع كل معالجة؛ إن كُتب بالدولار فلا بد من سعر الصرف
    if (!noMoney && !(sMoney.value > 0)) {
      toast("اكتب المبلغ المراد تحصيله من المريض لهذه المعالجة.", "warn");
      return;
    }
    const m = noMoney ? { amount: 0, foreign: undefined } : sMoney.result();
    if (!m) {
      toast("اكتب سعر الدولار اليوم.", "warn");
      return;
    }
    const paid = !noMoney && sPaid.value > 0 ? sPaid.result() : null;
    if (!noMoney && sPaid.value > 0 && !paid) {
      toast("اكتب سعر الدولار للمبلغ المدفوع.", "warn");
      return;
    }
    addSession({
      patientId,
      date: sDate,
      procedure: sProc.trim(),
      tooth: sTooth.trim() || undefined,
      cost: m.amount,
      foreign: m.foreign,
      notes: sNotes.trim() || undefined,
    });
    if (paid) {
      addPayment({
        patientId,
        date: sDate,
        amount: paid.amount,
        foreign: paid.foreign,
        note: `دفعة عند الجلسة: ${sProc.trim()}`,
      });
    }
    onClose();
    setSProc("");
    setSTooth("");
    sMoney.reset();
    sPaid.reset();
    setSNotes("");
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="تسجيل جلسة">
      <DateField label="التاريخ" value={sDate} onChange={(v) => v && setSDate(v)} />
      <FieldRow label="الإجراء">
        <View className="flex-row flex-wrap gap-2">
          {procedures.map((p) => (
            <Chip key={p.name} label={p.name} selected={sProc === p.name} color={TYPE_META.private.hex} onPress={() => pickProcedure(p.name)} />
          ))}
        </View>
      </FieldRow>
      <Field value={sProc} onChangeText={pickProcedure} placeholder="أو اكتب الإجراء" />
      <Field label="رقم السن" value={sTooth} onChangeText={setSTooth} placeholder="36" keyboardType="number-pad" />
      <MoneyField label="المبلغ المطلوب من المريض" m={sMoney} />
      {can("clinic_payments", true) ? <MoneyField label="المدفوع الآن (اختياري — الباقي لاحقًا)" m={sPaid} /> : null}
      {sMoney.value > 0 && sPaid.value > 0 && sMoney.cur === "base" && sPaid.cur === "base" ? (
        <Text className="text-sm text-muted mb-3">
          المتبقي بعد هذه الجلسة: {fmtMoney(Math.max(0, sMoney.value - sPaid.value), currency)}
        </Text>
      ) : null}
      {tpls.length > 0 ? (
        <FieldRow label="قوالبي (اضغط لتعبئة الملاحظات)">
          <View className="flex-row flex-wrap gap-2">
            {tpls.map((t) => (
              <Chip key={t.id} label={t.name} selected={false} color={TYPE_META.private.hex} onPress={() => applyTpl(t.id)} />
            ))}
          </View>
        </FieldRow>
      ) : null}
      <DictateField label="ملاحظات" value={sNotes} onChangeText={setSNotes} multiline />
      {sNotes.trim() ? (
        <View className="mb-3 self-start">
          <Button small label="حفظ الملاحظات كقالب" icon="bookmark-outline" variant="soft" onPress={saveTpl} />
        </View>
      ) : null}
      <Button label="حفظ الجلسة" icon="checkmark" type="private" onPress={saveSession} />
    </Sheet>
  );
}
