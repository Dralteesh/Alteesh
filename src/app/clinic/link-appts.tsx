import { actWithUndo } from "@/lib/common/undoDelete";
import { useMemo } from "react";
import { View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { useTheme } from "@/hooks/ui/useTheme";
import { withAccess } from "@/hooks/clinic/useRole";
import { suggestApptLinks, type LinkSuggestion } from "@/lib/schedule/apptLinks";
import { itemTeeth, teethLabel } from "@/lib/treatment/clinicLink";
import { fmtDateShort, todayISO } from "@/lib/common/dates";
import { fmtMoney } from "@/lib/common/format";
import { itemNet } from "@/lib/money/planFinance";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { BAlert, BBig, BBtn, BEmpty, BPill, BSub, BTile } from "@/components/bento/kit";

/**
 * ربط المواعيد القادمة القديمة ببنود الخطة. الاقتراحات فقط؛ لا شيء يُربط دون ضغطة.
 * الربط يعدّل `planItemIds` في الموعد ولا يُنشئ جلسة ولا دفعة؛ لكن عند «إنهاء الزيارة» يُنجَز البند المربوط
 * ويُضاف صافيه لرصيد المريض (وهذا المقصود من الربط).
 */
function LinkApptsScreen() {
  useTheme();
  const currency = useSettings((s) => s.currency);
  const appointments = useClinic((s) => s.appointments);
  const plans = useClinic((s) => s.plans);
  const patients = useClinic((s) => s.patients);
  const updateAppointment = useClinic((s) => s.updateAppointment);
  const byId = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

  const today = todayISO();
  const list = useMemo(() => suggestApptLinks(appointments, plans, today), [appointments, plans, today]);
  const exact = useMemo(() => list.filter((x) => x.confidence === "exact"), [list]);

  const link = (sgs: LinkSuggestion[], message: string) => {
    const prev = sgs.map((x) => ({ id: x.appt.id, ids: x.appt.planItemIds }));
    actWithUndo(
      message,
      () => sgs.forEach((x) => updateAppointment(x.appt.id, { planItemIds: x.items.map((i) => i.id) })),
      () => prev.forEach((p) => updateAppointment(p.id, { planItemIds: p.ids })),
    );
  };

  return (
      <Screen title="ربط المواعيد بالخطة" subtitle={`${list.length} موعد قادم يحتاج مراجعة`} back stats={[{ label: "تحتاج مراجعة", value: list.length }, { label: "مطابقة بالسن", value: exact.length }]}>
        {list.length === 0 ? (
          <BEmpty icon="check-gold" title="لا مواعيد تحتاج ربطًا" hint="المواعيد القادمة إما مربوطة ببنودها، أو لا يوجد بند مفتوح يطابقها" />
        ) : (
          <View style={{ gap: 8 }}>
            <BSub numberOfLines={6} size={12}>
              هذه مواعيد قادمة غير مربوطة ببنود الخطة، فتظهر بنودها في «يحتاجون موعدًا» رغم أن لها موعدًا. راجع كل اقتراح ثم اضغط «ربط». عند إنهاء زيارة موعد مربوط يُنجَز البند ويُضاف صافيه لرصيد المريض.
            </BSub>
            {exact.length > 0 ? <BBtn label={`ربط المطابقة بالسن (${exact.length})`} icon="git-merge-outline" big flex={false} onPress={() => link(exact, `رُبط ${exact.length} موعد ببنوده.`)} /> : null}
            {list.map((x, i) => {
              const isExact = x.confidence === "exact";
              const tone = "appt" as const;
              return (
                <BTile key={x.appt.id} tone={tone} gap={6}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <BBig tone={tone} size={16}>{byId.get(x.appt.patientId)?.name ?? "مريض"}</BBig>
                      <BSub tone={tone} size={12} numberOfLines={2}>{`${fmtDateShort(x.appt.date)} • ${x.appt.startTime} • ${x.appt.procedure}`}</BSub>
                    </View>
                    <BPill label={isExact ? "✓ مطابق بالسن" : "؟ محتمل"} tone={isExact ? "good" : "warn"} />
                  </View>
                  {x.items.map((it) => (
                    <View key={it.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <BSub tone={tone} size={14} numberOfLines={1}>{`${it.procedure}${itemTeeth(it).length ? ` • سن ${teethLabel(itemTeeth(it))}` : ""}`}</BSub>
                      </View>
                      <BSub tone={tone} size={14} numberOfLines={1}>{fmtMoney(itemNet(it), currency)}</BSub>
                    </View>
                  ))}
                  {!isExact ? <BAlert tone="warn" text="الموعد بلا أسنان، وهذا البند الوحيد المفتوح بنفس الإجراء. تأكد قبل الربط." /> : null}
                  {x.missingTeeth.length ? <BAlert tone="warn" text={`لا بند مفتوح للأسنان: ${teethLabel(x.missingTeeth)}`} /> : null}
                  <BBtn label="ربط" icon="link-outline" variant="soft" flex={false} onPress={() => link([x], "رُبط الموعد ببنده.")} style={{ alignSelf: "flex-start" }} />
                </BTile>
              );
            })}
          </View>
        )}
      </Screen>
    );
}

export default withAccess(LinkApptsScreen, "clinic_appointments", true);
