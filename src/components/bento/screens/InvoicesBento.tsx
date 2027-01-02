import { PaymentSheet } from "@/components/clinic/patient/PaymentSheet";
import { useRole } from "@/hooks/clinic/useRole";
import { useOpenPatient } from "@/hooks/clinic/useOpenPatient";
import { useEffect, useMemo, useState } from "react";
import { Alert, FlatList, ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { DateField } from "@/components/ui/pickers";
import { PatientPick } from "@/components/clinic/patient/PatientPick";
import { BBtn, BEmpty, BListRow, BScreen, BSearch, bMatch } from "@/components/bento/kit";
import { cardRowStyle } from "@/components/bento/screens/shared";
import { InvoicesTable } from "@/components/clinic/tables/InvoicesTable";
import { Button } from "@/components/ui/Button";
import { confirmAction } from "@/lib/platform/confirmAction";
import { useWideTable } from "@/hooks/ui/useWideTable";
import { Field } from "@/components/ui/Field";
import { DictateField } from "@/components/ui/DictateField";
import { Pressable } from "@/components/ui/Press";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { B, BS } from "@/design/bento";
import { buildDocCtx } from "@/lib/documents/docCtx";
import { fmtDateShort, todayISO } from "@/lib/common/dates";
import { fmtMoney, parseAmount, toWesternDigits } from "@/lib/common/format";
import { uid } from "@/lib/common/id";
import { sharePdf } from "@/lib/documents/pdf";
import { invoiceHtml } from "@/lib/documents/pdfHtml";
import { patientBalance, useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { useSettings } from "@/store/settings/useSettings";
import { toast } from "@/store/ui/useToast";
import { billedSessionIds, invoiceDraft, preselectFromPlan, preselectFromVisit } from "@/lib/money/invoiceLink";
import type { Invoice, InvoiceLine } from "@/types/extras";

const sumOf = (lines: InvoiceLine[], discount: number) => Math.max(0, lines.reduce((a, l) => a + l.qty * l.price, 0) - discount);

/** الفواتير بشكل bento: ترويسة بعدد الفواتير وإجماليها، قائمة بطاقة واحدة، وزر «+ فاتورة جديدة» */
export function InvoicesBento() {
  const params = useLocalSearchParams<{ patientId?: string; planId?: string; sessionIds?: string }>();
  const invoices = useExtras((s) => s.invoices);
  const addInvoice = useExtras((s) => s.addInvoice);
  const removeInvoice = useExtras((s) => s.removeInvoice);
  const patients = useClinic((s) => s.patients);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const treatPlans = useClinic((s) => s.plans);
  const currency = useSettings((s) => s.currency);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

  const openPatient = useOpenPatient();
  const [open, setOpen] = useState(false);
  const [pid, setPid] = useState<string | undefined>(params.patientId);
  const [date, setDate] = useState(todayISO());
  const [picked, setPicked] = useState<string[]>([]);
  const [manual, setManual] = useState<InvoiceLine[]>([]);
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("1");
  const [discount, setDiscount] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const canPay = useRole().can("clinic_payments", true);
  const [paying, setPaying] = useState<Invoice | null>(null);
  // المبلغ المقترح: صافي الفاتورة، ولا يتجاوز ما على المريض إن كان عليه أقل
  const payAmount = useMemo(() => {
    if (!paying) return undefined;
    const net = sumOf(paying.lines, paying.discount);
    const owed = patientBalance(paying.patientId, sessions, payments).balance;
    return owed > 0 ? Math.min(net, owed) : net;
  }, [paying, sessions, payments]);

  const billed = useMemo(() => billedSessionIds(invoices), [invoices]);
  const free = useMemo(
    () => (pid ? sessions.filter((s) => s.patientId === pid && !billed.has(s.id)).sort((a, b) => (a.date < b.date ? -1 : 1)) : []),
    [sessions, pid, billed],
  );
  // قادمٌ من «فاتورة» في خطة علاج: نحدّد جلسات بنودها المنجزة وغير المفوتَرة
  useEffect(() => {
    // ز1/و1: قادمٌ من «فاتورة الزيارة» (جلسات الزيارة غير المفوتَرة)
    if (params.sessionIds && params.patientId) {
      const ids = preselectFromVisit(params.sessionIds.split(",").filter(Boolean), sessions, params.patientId, billed);
      if (!ids.length) return;
      setPicked(ids);
      setNotes("فاتورة زيارة");
      setOpen(true);
      return;
    }
    if (!params.planId) return;
    const pl = treatPlans.find((x) => x.id === params.planId);
    if (!pl) return;
    setPicked(preselectFromPlan(pl, sessions, billed));
    setNotes(`خطة العلاج: ${pl.title}`);
    setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [q, setQ] = useState("");
  const listAll = useMemo(
    () => invoices.filter((i) => !params.patientId || i.patientId === params.patientId).sort((a, b) => b.number - a.number),
    [invoices, params.patientId],
  );
  const list = listAll.filter((x) => bMatch(q, byId.get(x.patientId)?.name, x.number, x.date));
  const listTotal = useMemo(() => listAll.reduce((a, i) => a + sumOf(i.lines, i.discount), 0), [listAll]);

  const draft = useMemo(() => invoiceDraft(free.filter((s) => picked.includes(s.id)), treatPlans), [free, picked, treatPlans]);
  const sessionLines: InvoiceLine[] = draft.lines;
  const lines = [...sessionLines, ...manual];
  // الحسم الكلي = خصم بنود الخطة المربوطة بالجلسات المختارة + الحسم اليدوي
  const disc = draft.itemDiscount + Math.max(0, parseAmount(toWesternDigits(discount)) || 0);

  const reset = () => {
    setPicked([]);
    setManual([]);
    setDesc("");
    setPrice("");
    setQty("1");
    setDiscount("");
    setNotes("");
    setDate(todayISO());
  };
  const openNew = () => {
    reset();
    setOpen(true);
  };

  const pdf = async (inv: Pick<Invoice, "number" | "date" | "lines" | "discount" | "notes" | "patientId">) => {
    const p = byId.get(inv.patientId);
    if (!p) return;
    setBusy(true);
    const bal = patientBalance(p.id, sessions, payments).balance;
    const err = await sharePdf(invoiceHtml(buildDocCtx(), p, { ...inv, balance: bal }), `فاتورة-${inv.number}-${p.name}`);
    setBusy(false);
    if (err) Alert.alert("PDF", err);
  };

  const addManual = () => {
    const pr = parseAmount(toWesternDigits(price));
    const q = Math.max(1, Math.round(Number(toWesternDigits(qty)) || 1));
    if (!desc.trim() || !pr || pr <= 0) return toast("اكتب البند والسعر", "warn");
    setManual((m) => [...m, { id: uid(), desc: desc.trim(), qty: q, price: pr }]);
    setDesc("");
    setPrice("");
    setQty("1");
  };

  const create = async () => {
    if (!pid) return toast("اختر المريض", "warn");
    if (!lines.length) return toast("اختر جلسات أو أضف بنداً يدويًا.", "warn");
    const data = { patientId: pid, date, lines, discount: disc, notes: notes.trim() || undefined, sessionIds: picked.filter((id) => free.some((s) => s.id === id)) };
    const number = addInvoice(data);
    setOpen(false);
    reset();
    await pdf({ ...data, number });
  };

  // confirmAction: على ويندوز Alert.alert لا يظهر شيئًا
  const confirmDelete = (id: string) => confirmAction("حذف الفاتورة", "تُحذف الفاتورة وتُحرَّر جلساتها لفوترتها من جديد. الدفعات لا تتأثر.", () => removeInvoice(id));
  const asTable = useWideTable();

  const sheet = (
    <Sheet visible={open} onClose={() => setOpen(false)} title="فاتورة جديدة">
      <PatientPick
        value={pid}
        onChange={(v) => {
          setPid(v);
          setPicked([]);
        }}
      />
      <DateField label="التاريخ" value={date} onChange={(v) => setDate(v ?? date)} />
      {pid ? (
        <>
          <Text w="semi" style={{ color: B.ink, marginBottom: 4 }}>
            جلسات غير مفوتَرة ({free.length})
          </Text>
          {free.length === 0 ? <Text style={{ fontSize: 12, color: B.muted, marginBottom: 8 }}>لا جلسات متاحة.</Text> : null}
          {free.map((s) => {
            const on = picked.includes(s.id);
            return (
              <Pressable
                key={s.id}
                onPress={() => setPicked((x) => (on ? x.filter((y) => y !== s.id) : [...x, s.id]))}
                accessibilityState={{ checked: on }}
                style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: BS.touch, borderBottomWidth: 1, borderBottomColor: B.line2 }}
              >
                <Ionicons name={on ? "checkbox" : "square-outline"} size={20} color={on ? B.navy : B.muted} />
                <Text style={{ flex: 1, fontSize: 14, color: B.ink }}>
                  {s.procedure}
                  {s.tooth ? ` (سن ${s.tooth})` : ""} • {fmtDateShort(s.date)}
                </Text>
                <Text style={{ fontSize: 14, color: B.ink }}>{fmtMoney(s.cost, currency)}</Text>
              </Pressable>
            );
          })}
        </>
      ) : null}
      <Text w="semi" style={{ color: B.ink, marginTop: 12, marginBottom: 4 }}>
        بند يدوي
      </Text>
      <Field value={desc} onChangeText={setDesc} placeholder="الوصف" />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Field value={price} onChangeText={setPrice} placeholder={`السعر (${currency})`} keyboardType="numeric" />
        </View>
        <View style={{ width: 80 }}>
          <Field value={qty} onChangeText={setQty} placeholder="الكمية" keyboardType="number-pad" />
        </View>
      </View>
      <Button label="إضافة البند" icon="add" variant="soft" onPress={addManual} />
      {manual.map((m) => (
        <Pressable
          key={m.id}
          onPress={() => setManual((x) => x.filter((y) => y.id !== m.id))}
          accessibilityLabel={`حذف البند ${m.desc}`}
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: BS.touch }}
        >
          <Text style={{ fontSize: 14, flex: 1, color: B.ink }}>
            {m.desc} × {m.qty}
          </Text>
          <Ionicons name="close-circle" size={18} color={B.muted} />
        </Pressable>
      ))}
      <View style={{ height: 12 }} />
      <Field label={`حسم (${currency})`} value={discount} onChangeText={setDiscount} keyboardType="numeric" placeholder="0" />
      <DictateField label="ملاحظات" value={notes} onChangeText={setNotes} multiline />
      {draft.itemDiscount > 0 ? <Text style={{ fontSize: 12, color: B.muted, marginBottom: 4 }}>يشمل خصم بنود الخطة {fmtMoney(draft.itemDiscount, currency)}{draft.discountNotes.length ? ` (${draft.discountNotes.join("، ")})` : ""}</Text> : null}
      <Text w="bold" style={{ color: B.ink, marginBottom: 8 }}>
        الصافي: {fmtMoney(sumOf(lines, disc), currency)}
      </Text>
      <Button label="حفظ وتصدير PDF" icon="checkmark" onPress={create} />
    </Sheet>
  );

  return (
    <BScreen
      title="الفواتير"
      subtitle={`${invoices.length} فاتورة`}
      back
      scroll={false}
      stickyHeader={<BSearch value={q} onChange={setQ} />}
      stats={list.length > 0 ? [{ label: "عدد الفواتير", value: list.length }] : undefined}
      hero={{ label: "إجمالي الفواتير", value: fmtMoney(listTotal, currency) }}
      cta={{ label: "+ فاتورة جديدة", onPress: openNew }}
      overlay={
        <>
          {sheet}
          {paying ? <PaymentSheet patientId={paying.patientId} visible onClose={() => setPaying(null)} amount={payAmount} note={`فاتورة رقم ${paying.number}`} /> : null}
        </>
      }
    >
      {asTable && list.length > 0 ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
          <InvoicesTable rows={list} byId={byId} currency={currency} busy={busy} onPdf={pdf} onRemove={(i) => confirmDelete(i.id)} onPay={canPay ? setPaying : undefined} />
        </ScrollView>
      ) : (
      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 16 }}
        ListEmptyComponent={q ? <BEmpty title="لا نتائج" /> : <BEmpty icon="receipt" title="لا فواتير" hint="أنشئ فاتورة من الجلسات أو ببنود يدوية" />}
        renderItem={({ item: i, index }) => {
          const p = byId.get(i.patientId);
          return (
            <View style={cardRowStyle(index, list.length)}>
              <BListRow
                title={`#${i.number} • ${p?.name ?? "مريض محذوف"}`}
                onTitlePress={openPatient(p)}
                sub={`${fmtDateShort(i.date)} • ${i.lines.length} بند`}
                value={fmtMoney(sumOf(i.lines, i.discount), currency)}
                last={index === list.length - 1}
                trailing={
                  <View style={{ flexDirection: "row", gap: 4 }}>
                    {canPay ? <BBtn icon="cash-outline" variant="soft" flex={false} accessibilityLabel={`سجّل دفعة للفاتورة ${i.number}`} onPress={() => setPaying(i)} /> : null}
                    <BBtn icon="share-outline" variant="soft" flex={false} accessibilityLabel={`تصدير PDF للفاتورة ${i.number}`} disabled={busy} onPress={() => pdf(i)} />
                    <BBtn icon="trash-outline" variant="bad" flex={false} accessibilityLabel="حذف الفاتورة" onPress={() => confirmDelete(i.id)} />
                  </View>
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
