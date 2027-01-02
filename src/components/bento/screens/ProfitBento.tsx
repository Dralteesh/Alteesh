import { useMemo, useState } from "react";
import { ReportsTabs } from "@/components/clinic/reports/ReportsTabs";
import { Alert, View } from "react-native";
import { BBar, BBig, BBtn, BGrid, BListCard, BListRow, BScreen, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { GoalBar } from "@/components/clinic/today/GoalBar";
import { Text } from "@/components/ui/Text";
import { EXPENSE_CATEGORIES } from "@/constants/clinic";
import { B, BS } from "@/design/bento";
import { useTheme } from "@/hooks/ui/useTheme";
import { toISO } from "@/lib/common/dates";
import { buildDocCtx } from "@/lib/documents/docCtx";
import { shareXlsx, type SheetData } from "@/lib/documents/exportXlsx";
import { fmtMoney } from "@/lib/common/format";
import { sharePdf } from "@/lib/documents/pdf";
import { profitHtml } from "@/lib/documents/pdfHtml";
import { patientPlanFinance } from "@/lib/money/planFinance";
import { buildProfit, monthLabel, shiftMonth } from "@/lib/money/profit";
import { patientBalance, useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";

/** سطر نصي صغير حين لا بيانات في القسم */
function EmptyLine({ text }: { text: string }) {
  return (
    <Text style={{ fontSize: 14, color: B.muted, textAlign: "center", paddingVertical: 16 }}>{text}</Text>
  );
}

/** الربح الشهري بشكل bento: صافي الربح، المقبوض حسب الأسبوع، المصاريف والإيراد وربح الخطط، مع PDF وExcel */
export function ProfitBento() {
  useTheme();
  const currency = useSettings((s) => s.currency);
  const clinicName = useSettings((s) => s.clinicName);
  const nowMonth = toISO(new Date()).slice(0, 7);
  const [month, setMonth] = useState(nowMonth);
  const [busy, setBusy] = useState(false);
  const patients = useClinic((s) => s.patients);
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const expenses = useClinic((s) => s.expenses);
  const plans = useClinic((s) => s.plans);

  const r = useMemo(() => buildProfit(month, { sessions, payments, expenses, plans, patients }), [month, sessions, payments, expenses, plans, patients]);
  const prevMonth = shiftMonth(month, -1);
  const prev = useMemo(() => buildProfit(prevMonth, { sessions, payments, expenses, plans, patients }), [prevMonth, sessions, payments, expenses, plans, patients]);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p.name])), [patients]);

  /** مقارنة بالشهر السابق (تظهر فقط حين كان ربحه موجبًا) */
  const compare = useMemo(() => {
    if (prev.net <= 0) return null;
    const pct = Math.round(((r.net - prev.net) / prev.net) * 100);
    const name = monthLabel(prevMonth);
    if (pct === 0) return `مطابق لـ ${name}`;
    return pct > 0 ? `أعلى من ${name} بـ ${pct}٪` : `أقل من ${name} بـ ${Math.abs(pct)}٪`;
  }, [prev.net, r.net, prevMonth]);

  /** المقبوض (صافي) لكل أسبوع من الشهر: 1–7، 8–14، 15–21، 22–نهاية الشهر */
  const weeks = useMemo(() => {
    const w = [0, 0, 0, 0];
    for (const p of payments) {
      if (!p.date.startsWith(month)) continue;
      const day = Number(p.date.slice(8, 10));
      const i = day <= 7 ? 0 : day <= 14 ? 1 : day <= 21 ? 2 : 3;
      w[i] += p.amount;
    }
    return w;
  }, [payments, month]);
  const weekMax = Math.max(1, ...weeks);

  const pdf = async () => {
    if (busy) return;
    setBusy(true);
    const err = await sharePdf(profitHtml(buildDocCtx(), r), `ربح-${month}`);
    setBusy(false);
    if (err) Alert.alert("PDF", err);
  };

  /** Excel: أوراق الشهر (الدفعات/المصاريف) + أرصدة المرضى وخطط العلاج الحالية (نفس محتوى الكلاسيكي) */
  const excel = async () => {
    if (busy) return;
    setBusy(true);
    const inM = (d: string) => d.startsWith(month);
    const sheets: SheetData[] = [
      {
        name: "الملخص",
        rows: [["البند", "المبلغ"], ["المقبوض (صافي)", r.collected], ["منه استرداد", r.refunds], ["المصاريف", r.expenses], ["صافي الربح", r.net], ["المستحق الجديد", r.charged]],
      },
      {
        name: "الدفعات",
        rows: [
          ["التاريخ", "المريض", "المبلغ", "النوع", "الخطة", "ملاحظة"],
          ...payments
            .filter((p) => inM(p.date))
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((p) => [p.date, byId.get(p.patientId) ?? "", p.amount, p.refund ? "استرداد" : "دفعة", plans.find((x) => x.id === p.planId)?.title ?? "", p.note ?? ""]),
        ],
      },
      {
        name: "المصاريف",
        rows: [
          ["التاريخ", "النوع", "المبلغ", "الخطة", "ملاحظة"],
          ...expenses.filter((e) => inM(e.date)).sort((a, b) => a.date.localeCompare(b.date)).map((e) => [e.date, EXPENSE_CATEGORIES[e.category] ?? e.category, e.amount, plans.find((x) => x.id === e.planId)?.title ?? "", e.note ?? ""]),
        ],
      },
      {
        name: "الذمم",
        rows: [
          ["المريض", "الهاتف", "المستحق", "المدفوع", "المتبقي"],
          ...patients
            .map((p) => ({ p, b: patientBalance(p.id, sessions, payments) }))
            .filter((x) => x.b.balance > 0)
            .sort((a, b) => b.b.balance - a.b.balance)
            .map((x) => [x.p.name, x.p.phone ?? "", x.b.charged, x.b.paid, x.b.balance]),
        ],
      },
      {
        name: "الخطط",
        rows: [
          ["المريض", "الخطة", "التكلفة", "الخصم", "الصافي", "المدفوع", "المتبقي", "مصاريف الخطة"],
          ...patients.flatMap((p) => patientPlanFinance(plans, payments, expenses, p.id).plans.map((f) => [p.name, f.plan.title, f.gross, f.discount, f.net, f.paid, f.remaining, f.expenses])),
        ],
      },
    ];
    const err = await shareXlsx(sheets, `مالية-${clinicName || "العيادة"}-${month}`);
    setBusy(false);
    if (err) Alert.alert("Excel", err);
  };

  return (
    <BScreen
      title="الربح الشهري"
      subtitle={monthLabel(month)}
      back
      stats={[
        { label: "المقبوض", value: fmtMoney(r.collected, currency) },
        { label: "المصاريف", value: fmtMoney(r.expenses, currency) },
      ]}
      cta={{ label: "شارك الملخص (PDF)", onPress: pdf, loading: busy }}
    >
      <ReportsTabs active="profit" />
      {/* التنقل بين الأشهر */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: BS.gap }}>
        <BBtn icon="chevron-forward" variant="soft" flex={false} onPress={() => setMonth(shiftMonth(month, -1))} accessibilityLabel="الشهر السابق" />
        <Text w="bold" numberOfLines={1} style={{ flex: 1, textAlign: "center", fontSize: 16, color: B.ink }}>
          {monthLabel(month)}
        </Text>
        <BBtn icon="chevron-back" variant="soft" flex={false} disabled={month >= nowMonth} onPress={() => setMonth(shiftMonth(month, 1))} accessibilityLabel="الشهر التالي" />
      </View>

      {month === nowMonth ? <GoalBar showEmpty /> : null}

      <BGrid>
        <BTile tone={r.net >= 0 ? "money" : "bad"} span={6}>
          <BTileHead label="صافي الربح" icon="growth" tone={r.net >= 0 ? "money" : "bad"} />
          <BBig size={34} tone={r.net >= 0 ? "money" : "bad"}>
            {fmtMoney(r.net, currency)}
          </BBig>
          {compare ? (
            <BSub tone={r.net >= 0 ? "money" : "bad"} numberOfLines={1}>
              {compare}
            </BSub>
          ) : null}
        </BTile>
        <BTile tone="money" span={r.refunds > 0 ? 3 : 6}>
          <BTileHead label="المستحق الجديد" icon="bars-dollar" tone="money" />
          <BBig size={22} tone="money">
            {fmtMoney(r.charged, currency)}
          </BBig>
        </BTile>
        {r.refunds > 0 ? (
          <BTile tone="money" span={3}>
            <BTileHead label="منها استرداد" icon="refund" tone="money" />
            <BBig size={22} tone="money">
              {fmtMoney(r.refunds, currency)}
            </BBig>
          </BTile>
        ) : null}
      </BGrid>

      <BListCard title="المقبوض حسب الأسبوع">
        <View style={{ gap: 8, paddingBottom: 10 }}>
          {weeks.map((v, i) => (
            <BBar key={i} label={`الأسبوع ${i + 1}`} value={v} max={weekMax} tone={i % 2 === 0 ? "navy" : "accent"} valueLabel={fmtMoney(v, currency)} />
          ))}
        </View>
      </BListCard>

      <BBtn label="تصدير Excel" icon="grid-outline" variant="soft" flex={false} loading={busy} onPress={excel} />

      <BListCard title="المصاريف حسب النوع">
        {r.expenseByCat.length === 0 ? (
          <EmptyLine text="لا مصاريف" />
        ) : (
          r.expenseByCat.map((x, i) => <BListRow key={x.cat} title={x.cat} value={fmtMoney(x.total, currency)} last={i === r.expenseByCat.length - 1} />)
        )}
      </BListCard>

      <BListCard title="الإيراد حسب الإجراء">
        {r.byProcedure.length === 0 ? (
          <EmptyLine text="لا جلسات" />
        ) : (
          r.byProcedure.slice(0, 10).map((x, i, arr) => <BListRow key={x.name} title={x.name} sub={`${x.count} جلسة`} value={fmtMoney(x.total, currency)} last={i === arr.length - 1} />)
        )}
      </BListCard>

      <BListCard title="ربح الخطط">
        {r.byPlan.length === 0 ? (
          <EmptyLine text="لا دفعات أو مصاريف مربوطة بخطط هذا الشهر" />
        ) : (
          r.byPlan.slice(0, 12).map((x, i, arr) => (
            <BListRow
              key={`${x.patient}-${x.title}-${i}`}
              title={`${x.patient} — ${x.title}`}
              sub={`مقبوض ${fmtMoney(x.collected, currency)} • مصاريف ${fmtMoney(x.expenses, currency)}`}
              value={fmtMoney(x.profit, currency)}
              last={i === arr.length - 1}
            />
          ))
        )}
      </BListCard>
    </BScreen>
  );
}
