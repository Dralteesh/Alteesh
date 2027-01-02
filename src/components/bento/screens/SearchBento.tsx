import { useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { useRouter } from "expo-router";
import { EditMoneySheet, type MoneyTarget } from "@/components/clinic/money/EditMoneySheet";
import { BEmpty, BInput, BListRow, BScreen, type BPillTone } from "@/components/bento/kit";
import { cardRowStyle } from "@/components/bento/screens/shared";
import { useRole } from "@/hooks/clinic/useRole";
import { fmtDateShort, toISO } from "@/lib/common/dates";
import { appointmentsByType, parseTypeQuery, typeQueryShort } from "@/lib/patients/typeQuery";
import { fmtMoney } from "@/lib/common/format";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";

/** تطبيع الحروف العربية والأرقام (نفس تطبيع النسخة الكلاسيكية تمامًا) */
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

type Row = { key: string; title: string; sub?: string; value?: string; pill: string; tone: BPillTone; onPress: () => void };

/** بحث شامل بشكل bento: شريط بحث ثابت وقائمة نتائج واحدة بشارة نوع لكل نتيجة */
export function SearchBento() {
  const router = useRouter();
  const { can } = useRole();
  const seePay = can("clinic_payments");
  const currency = useSettings((s) => s.currency);
  const patients = useClinic((s) => s.patients);
  const payments = useClinic((s) => s.payments);
  const plans = useClinic((s) => s.plans);
  const appointments = useClinic((s) => s.appointments);
  const sessions = useClinic((s) => s.sessions);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<MoneyTarget>(null);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

  const rows = useMemo<Row[] | null>(() => {
    const t = norm(q.trim());
    if (t.length < 2) return null;
    const nameOf = (id: string) => byId.get(id)?.name ?? "مريض";
    const has = (...v: (string | number | undefined)[]) => v.some((x) => x !== undefined && norm(String(x)).includes(t));
    const out: Row[] = [];
    // «تقويم غدًا» / «أحمد زرع»: مواعيد حسب النوع واليوم (أ8) أولًا
    const tq = parseTypeQuery(q, toISO(new Date()));
    if (tq) {
      for (const a of appointmentsByType(tq, appointments, byId, toISO(new Date())).slice(0, 20)) {
        out.push({
          key: `ty-${a.id}`,
          title: `${nameOf(a.patientId)} — ${a.procedure}`,
          sub: `${fmtDateShort(a.date)} • ${a.startTime}`,
          pill: typeQueryShort(tq),
          tone: "info",
          onPress: () => router.push({ pathname: "/clinic/appointment-form", params: { id: a.id } } as never),
        });
      }
    }
    for (const p of patients.filter((x) => has(x.name, x.phone)).slice(0, 8)) {
      out.push({ key: `pt-${p.id}`, title: p.name, sub: p.phone, pill: "مرضى", tone: "info", onPress: () => router.push({ pathname: "/clinic/patient/[id]", params: { id: p.id } } as never) });
    }
    for (const p of plans.filter((x) => has(x.title, nameOf(x.patientId), ...x.items.map((i) => i.procedure))).slice(0, 8)) {
      out.push({
        key: `pl-${p.id}`,
        title: `${nameOf(p.patientId)} — ${p.title}`,
        sub: p.items.map((i) => i.procedure).join("، "),
        pill: "خطط علاج",
        tone: "light",
        onPress: () => router.push({ pathname: "/clinic/plan", params: { patientId: p.patientId } } as never),
      });
    }
    if (seePay) {
      for (const p of payments.filter((x) => has(x.note, nameOf(x.patientId), x.date, Math.abs(x.amount))).slice(0, 10)) {
        out.push({
          key: `pay-${p.id}`,
          title: nameOf(p.patientId),
          sub: `${fmtDateShort(p.date)}${p.note ? ` • ${p.note}` : ""}`,
          value: `${p.amount < 0 ? "−" : "+"}${fmtMoney(Math.abs(p.amount), currency)}`,
          pill: "دفعات",
          tone: p.amount < 0 ? "bad" : "good",
          onPress: () => setEdit({ kind: "payment", id: p.id }),
        });
      }
    }
    for (const s of sessions.filter((x) => has(x.procedure, x.notes, nameOf(x.patientId), x.date, x.cost)).slice(0, 10)) {
      out.push({ key: `se-${s.id}`, title: `${nameOf(s.patientId)} — ${s.procedure}`, sub: fmtDateShort(s.date), value: fmtMoney(s.cost, currency), pill: "جلسات وذمم", tone: "warn", onPress: () => setEdit({ kind: "session", id: s.id }) });
    }
    for (const a of appointments.filter((x) => has(x.procedure, nameOf(x.patientId), x.date, x.notes)).slice(0, 8)) {
      out.push({
        key: `ap-${a.id}`,
        title: `${nameOf(a.patientId)} — ${a.procedure}`,
        sub: `${fmtDateShort(a.date)} • ${a.startTime}`,
        pill: "مواعيد",
        tone: "gray",
        onPress: () => router.push({ pathname: "/clinic/appointment-form", params: { id: a.id } } as never),
      });
    }
    return out;
  }, [q, patients, plans, payments, sessions, appointments, seePay, byId, currency, router]);

  return (
    <BScreen
      title="بحث شامل"
      subtitle="مرضى • دفعات • خطط • مواعيد"
      back
      scroll={false}
      stickyHeader={<BInput label="ابحث" value={q} onChangeText={setQ} placeholder="اسم مريض، رقم، مبلغ، إجراء، تاريخ 2026-11..." autoFocus />}
      overlay={<EditMoneySheet target={edit} onClose={() => setEdit(null)} />}
    >
      {!rows ? (
        <BEmpty icon="search" title="اكتب حرفين على الأقل" hint="يبحث في المرضى والدفعات والخطط والمواعيد والجلسات معًا" />
      ) : rows.length === 0 ? (
        <BEmpty icon="tooth" title="لا نتائج" hint="جرّب كلمة أقصر أو الاسم فقط" />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
          renderItem={({ item, index }) => (
            <View style={cardRowStyle(index, rows.length)}>
              <BListRow title={item.title} sub={item.sub} value={item.value} pill={item.pill} pillTone={item.tone} onPress={item.onPress} last={index === rows.length - 1} />
            </View>
          )}
        />
      )}
    </BScreen>
  );
}
