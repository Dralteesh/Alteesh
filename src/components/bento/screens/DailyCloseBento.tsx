import { useMemo, useState } from "react";
import { Linking, Share, View } from "react-native";
import { BBtn, BEmpty, BGrid, BListCard, BListRow, BPill, BScreen, BSectionTitle, BSub, BTile, BTileHead, BBig, type BPillTone } from "@/components/bento/kit";
import { DateField } from "@/components/pickers";
import { STATUS_META } from "@/constants/clinic";
import { useRole } from "@/hooks/useRole";
import { useTheme } from "@/hooks/useTheme";
import { addDays, toISO } from "@/lib/dates";
import { fmtMoney } from "@/lib/format";
import { whatsappLink } from "@/lib/phone";
import { waPhone, waName } from "@/lib/guardian";
import { waText } from "@/lib/waText";
import { patientBalance, useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";

/** لون شارة حالة الموعد */
const STATUS_TONE: Record<string, BPillTone> = {
  done: "good",
  arrived: "info",
  scheduled: "gray",
  no_show: "bad",
  postponed: "warn",
  cancelled: "gray",
};

/** الإغلاق اليومي بشكل bento: المقبوض، المستحق، المواعيد، المتبقي عند المرضى، وقفل اليوم */
export function DailyCloseBento() {
  useTheme();
  const currency = useSettings((s) => s.currency);
  const clinicName = useSettings((s) => s.clinicName);
  const [date, setDate] = useState(toISO(new Date()));
  const closedThrough = useSettings((s) => s.closedThrough);
  // قفل اليوم مشترك للعيادة: يقفله ويفتحه المالك والطبيب فقط؛ غيرهما يرى الحالة
  const canLock = useRole().can("clinic_settings", true);
  const updateSettings = useSettings((s) => s.update);
  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

  const d = useMemo(() => {
    const pays = payments.filter((p) => p.date === date);
    const sess = sessions.filter((s) => s.date === date);
    const appts = appointments.filter((a) => a.date === date);
    const collected = pays.reduce((a, p) => a + p.amount, 0);
    const charged = sess.reduce((a, s) => a + s.cost, 0);
    const counts: Record<string, number> = {};
    for (const a of appts) counts[a.status] = (counts[a.status] ?? 0) + 1;
    // مرضى زاروا اليوم (موعد منتهٍ أو جلسة) وما زال عليهم رصيد
    const seen = new Set<string>([...appts.filter((a) => a.status === "done" || a.status === "arrived").map((a) => a.patientId), ...sess.map((s) => s.patientId)]);
    const owing = [...seen]
      .map((id) => ({ id, bal: patientBalance(id, sessions, payments).balance }))
      .filter((x) => x.bal > 0)
      .sort((a, b) => b.bal - a.bal);
    const owingTotal = owing.reduce((a, o) => a + o.bal, 0);
    return { pays, sess, appts, collected, charged, counts, owing, owingTotal };
  }, [date, payments, sessions, appointments]);

  const summary = () =>
    [
      `إغلاق ${clinicName || "العيادة"} — ${date}`,
      `المقبوض: ${fmtMoney(d.collected, currency)} (${d.pays.length} دفعة)`,
      `المستحق الجديد (علاجات/ذمم): ${fmtMoney(d.charged, currency)}`,
      `المواعيد: ${d.appts.length}${Object.keys(d.counts).length ? ` (${Object.entries(d.counts).map(([k, v]) => `${STATUS_META[k as keyof typeof STATUS_META]?.label ?? k} ${v}`).join("، ")})` : ""}`,
      d.owing.length ? `عليهم رصيد:\n${d.owing.map((o) => `- ${byId.get(o.id)?.name ?? "مريض"}: ${fmtMoney(o.bal, currency)}`).join("\n")}` : "لا أرصدة على من زاروا اليوم.",
    ].join("\n");

  const closed = !!closedThrough && date <= closedThrough;
  const statusEntries = Object.entries(d.counts);

  return (
    <BScreen title="الإغلاق اليومي" subtitle={date} back>
      <DateField label="اليوم" value={date} onChange={(v) => v && setDate(v)} />

      <BGrid>
        <BTile tone="navy" span={6}>
          <BTileHead label="المقبوض اليوم" icon="growth" tone="navy" />
          <BBig size={34} tone="navy">
            {fmtMoney(d.collected, currency)}
          </BBig>
          <BSub tone="navy">{d.pays.length === 1 ? "من دفعة واحدة" : `من ${d.pays.length} دفعة`}</BSub>
        </BTile>
        <BTile tone="blue" span={3}>
          <BTileHead label="المستحق الجديد" icon="receipt" tone="blue" />
          <BBig size={24} tone="blue">
            {fmtMoney(d.charged, currency)}
          </BBig>
        </BTile>
        <BTile tone="beige" span={3}>
          <BTileHead label="عدد المواعيد" icon="calendar-plus" tone="beige" />
          <BBig size={24} tone="beige">
            {d.appts.length}
          </BBig>
          {statusEntries.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
              {statusEntries.map(([k, v]) => (
                <BPill key={k} label={`${STATUS_META[k as keyof typeof STATUS_META]?.label ?? k} ${v}`} tone={STATUS_TONE[k] ?? "gray"} />
              ))}
            </View>
          ) : null}
        </BTile>
        <BTile tone="light" span={6}>
          <BTileHead label="المتبقي عند المرضى" icon="wallet" />
          <BBig size={22}>{fmtMoney(d.owingTotal, currency)}</BBig>
          <BSub>{d.owing.length === 1 ? "مريض واحد" : `${d.owing.length} مريضًا`}</BSub>
        </BTile>
      </BGrid>

      <BSectionTitle title="عليهم رصيد بعد زيارة اليوم" />
      {d.owing.length === 0 ? (
        <BEmpty icon="check-gold" title="لا أرصدة على من زاروا اليوم" />
      ) : (
        <BListCard>
          {d.owing.map((o, i) => {
            const p = byId.get(o.id);
            return (
              <BListRow
                key={o.id}
                title={p?.name ?? "مريض"}
                value={fmtMoney(o.bal, currency)}
                last={i === d.owing.length - 1}
                trailing={
                  waPhone(p) ? (
                    <BBtn
                      icon="logo-whatsapp"
                      variant="good"
                      flex={false}
                      accessibilityLabel="تذكير واتساب بالمتبقي"
                      onPress={() => Linking.openURL(whatsappLink(waPhone(p)!, waText("balance", { name: waName(p), amount: fmtMoney(o.bal, currency), clinic: clinicName })))}
                    />
                  ) : undefined
                }
              />
            );
          })}
        </BListCard>
      )}

      <BTile tone={closed ? "good" : "light"}>
        {closed ? (
          <>
            <BBig size={16} tone="good" numberOfLines={2}>
              هذا اليوم مغلق ماليًا
            </BBig>
            <BSub tone="good" numberOfLines={4}>
              تعديل أو حذف دفعاته وذممه يطلب تأكيدًا. (الإغلاق شامل حتى {closedThrough})
            </BSub>
          </>
        ) : (
          <>
            <BBig size={16} numberOfLines={2}>
              إغلاق اليوم ماليًا
            </BBig>
            <BSub numberOfLines={4}>
              {canLock ? "يقفل هذا اليوم وما قبله: أي تعديل لاحق على دفعاته أو ذممه يطلب تأكيدًا صريحًا." : "اليوم مفتوح. الإغلاق المالي يتم من مالك العيادة أو الطبيب."}
            </BSub>
          </>
        )}
      </BTile>

      <View style={{ gap: 6 }}>
        {canLock && !closed ? <BBtn label="إغلاق وقفل" icon="lock-closed-outline" flex={false} onPress={() => updateSettings({ closedThrough: date })} /> : null}
        <BBtn label="مشاركة ملخص اليوم" icon="share-social-outline" variant="soft" flex={false} onPress={() => Share.share({ message: summary() })} />
        {canLock && closed ? (
          <BBtn label="إلغاء الإغلاق من هذا اليوم" icon="lock-open-outline" variant="bad" flex={false} onPress={() => updateSettings({ closedThrough: addDays(date, -1) })} />
        ) : null}
      </View>
    </BScreen>
  );
}
