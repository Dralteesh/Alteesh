import { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { useRole } from "@/hooks/clinic/useRole";
import { fmtMoney } from "@/lib/common/format";
import { photoKindLabel } from "@/lib/patients/photoModel";
import { billedSessionIds, preselectFromVisit } from "@/lib/money/invoiceLink";
import { dayHasMore, photoCounts, visitDay, visitGroups, visitRefOf, type VisitRef, type VisitSees } from "@/lib/visit/visitLink";
import { useSettings } from "@/store/settings/useSettings";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import { usePatientPhotos } from "@/store/clinic/usePatientPhotos";
import type { ClinicSession } from "@/types";

/**
 * ب1: لكل زيارة في قائمة الجلسات بطاقة «ما حدث اليوم» تُطوى افتراضيًا (عرض فقط، لا تكتب شيئًا).
 * `useVisitGroups` يحسب مرة واحدة لكل قائمة أي جلسة هي الأولى في زيارتها (فتظهر البطاقة مرة واحدة لكل زيارة).
 * الأقسام المحجوبة بالصلاحيات لا تُجمع أصلًا.
 */
export function useVisitGroups(sessions: ClinicSession[]) {
  const appts = useClinic((s) => s.appointments);
  return useMemo(() => visitGroups(sessions, appts), [sessions, appts]);
}

export function VisitDayToggle({ session, sessions, first }: { session: ClinicSession; sessions: ClinicSession[]; first: boolean }) {
  const [open, setOpen] = useState(false);
  if (!first) return null;
  return (
    <View style={{ marginTop: 6 }}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel="ما حدث في هذه الزيارة"
        hitSlop={6}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36 }}
      >
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={Clr.mute} />
        <Text w="semi" style={{ fontSize: 14, color: Clr.infoInk }}>
          ما حدث اليوم
        </Text>
      </Pressable>
      {open ? <VisitDayBody session={session} sessions={sessions} /> : null}
    </View>
  );
}

function Line({ icon, text, tag, go }: { icon: keyof typeof Ionicons.glyphMap; text: string; tag?: string; go?: () => void }) {
  const row = (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, paddingVertical: 3 }}>
      <Ionicons name={icon} size={16} color={Clr.mute} style={{ marginTop: 2 }} />
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
        {text}
        {tag ? <Text style={{ fontSize: 12, color: Clr.mute }}>{`  ${tag}`}</Text> : null}
      </Text>
      {go ? <Ionicons name="chevron-back" size={14} color={Clr.mute} style={{ marginTop: 3 }} /> : null}
    </View>
  );
  return go ? (
    <Pressable onPress={go} accessibilityRole="button" style={{ minHeight: 32 }}>
      {row}
    </Pressable>
  ) : (
    row
  );
}

/** يُبنى فقط عند الفتح: يقرأ المخازن ويجمع الزيارة */
function VisitDayBody({ session, sessions }: { session: ClinicSession; sessions: ClinicSession[] }) {
  const appointments = useClinic((s) => s.appointments);
  const ref = useMemo(() => visitRefOf(session, sessions, appointments), [session, sessions, appointments]);
  return <VisitDayContent vref={ref} />;
}

/** ز1/ز2: محتوى الزيارة (يُستعمل في بطاقة الجلسات وفي شاشة «الزيارة»). كل سطر يفتح مصدره */
export function VisitDayContent({ vref }: { vref: VisitRef }) {
  const router = useRouter();
  const { can } = useRole();
  const sessions = useClinic((s) => s.sessions);
  const currency = useSettings((s) => s.currency);
  const appointments = useClinic((s) => s.appointments);
  const plans = useClinic((s) => s.plans);
  const payments = useClinic((s) => s.payments);
  const prescriptions = useClinic((s) => s.prescriptions);
  const stockMoves = useClinic((s) => s.stockMoves);
  const inventory = useClinic((s) => s.inventory);
  const labOrders = useExtras((s) => s.labOrders);
  const invoices = useExtras((s) => s.invoices);
  const consents = useExtras((s) => s.consents);
  const exams = useExtras((s) => s.dentalExams);
  const cycles = useExtras((s) => s.sterilization);
  const photos = usePatientPhotos((s) => s.photos);

  const sees: VisitSees = {
    money: can("clinic_payments"),
    rx: can("clinic_prescriptions"),
    lab: can("clinic_lab_orders"),
    consents: can("clinic_consents"),
    exams: can("clinic_dental_exams"),
    photos: can("clinic_dental_exams"),
    steril: can("clinic_sterilization"),
    stock: can("clinic_stock_moves"),
  };

  const v = useMemo(() => {
    const mine = <T extends { patientId: string }>(l: T[]) => l.filter((x) => x.patientId === vref.patientId);
    const ref = vref;
    return visitDay(
      ref,
      {
        appointments,
        sessions,
        plans,
        payments: mine(payments),
        prescriptions: mine(prescriptions),
        stockMoves,
        labOrders: mine(labOrders),
        consents: mine(consents),
        exams: mine(exams),
        cycles,
        photos: mine(photos),
      },
      sees,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vref, sessions, appointments, plans, payments, prescriptions, stockMoves, labOrders, consents, exams, cycles, photos]);

  const pid = vref.patientId;
  const to = (pathname: string) => () => router.push({ pathname, params: { patientId: pid } } as never);
  const file = () => router.push({ pathname: "/clinic/patient/[id]", params: { id: pid } } as never);
  const itemName = (id: string) => inventory.find((i) => i.id === id)?.name ?? "مادة";
  const approx = (a: boolean) => (a ? "تقريبي" : undefined);
  const pc = photoCounts(v.photos);
  // و1: جلسات هذه الزيارة غير المفوتَرة (لمن يملك صلاحية الفواتير)
  const unbilled = can("clinic_invoices", true) ? preselectFromVisit(v.sessions.map((s) => s.id), sessions, pid, billedSessionIds(invoices)) : [];

  if (!dayHasMore(v) && v.sessions.length <= 1)
    return <Text style={{ fontSize: 12, color: Clr.mute, paddingVertical: 4 }}>لا شيء آخر مسجَّل لهذه الزيارة.</Text>;

  return (
    <View style={{ marginTop: 2, paddingStart: 4, borderStartWidth: 2, borderStartColor: Clr.faint }}>
      {v.open ? <Line icon="play-circle-outline" text="المريض على الكرسي الآن" /> : null}
      {v.planned.map((p) => (
        <Line key={p.id} icon="time-outline" text={`مخطَّط ولم يُنجَز: ${p.label}`} />
      ))}
      {v.sessions.map((s) => (
        <Line key={s.id} icon="medkit-outline" text={`${s.procedure}${s.tooth ? ` • سن ${s.tooth}` : ""}${sees.money ? ` • ${fmtMoney(s.cost, currency)}` : ""}`} />
      ))}
      {unbilled.length ? (
        <Line icon="receipt-outline" text={`فاتورة الزيارة (${unbilled.length} ${unbilled.length === 1 ? "بند" : "بنود"} غير مفوتَر)`} go={() => router.push({ pathname: "/clinic/invoices", params: { patientId: pid, sessionIds: unbilled.join(",") } } as never)} />
      ) : null}
      {v.payments.map((p) => (
        <Line key={p.id} icon="cash-outline" text={`${p.refund ? "استرداد" : "دفعة"} ${fmtMoney(p.amount, currency)}${p.note ? ` • ${p.note}` : ""}`} tag={approx(p.approx)} go={file} />
      ))}
      {v.prescriptions.map((r) => (
        <Line key={r.id} icon="document-text-outline" text={`وصفة: ${r.drugs.join("، ") || "—"}`} tag={approx(r.approx)} go={file} />
      ))}
      {v.labs.map((o) => (
        <Line key={o.id} icon="flask-outline" text={`مخبر: ${o.work}${o.tooth ? ` • سن ${o.tooth}` : ""}${o.event ? ` • ${o.event}` : ""}`} tag={approx(o.approx)} go={to("/clinic/lab")} />
      ))}
      {v.consents.map((c) => (
        <Line key={c.id} icon="document-attach-outline" text={`موافقة: ${c.title} • ${c.signed ? "موقَّعة" : "غير موقَّعة"}`} tag={approx(c.approx)} go={to("/clinic/consents")} />
      ))}
      {v.exams.map((e) => (
        <Line key={e.id} icon="clipboard-outline" text={`فحص وتشخيص${e.diagnoses ? ` (${e.diagnoses})` : ""}`} tag={approx(e.approx)} go={to("/clinic/exams")} />
      ))}
      {v.photos.length ? (
        <Line
          icon="images-outline"
          text={`صور: ${(Object.keys(pc) as (keyof typeof pc)[]).map((k) => `${photoKindLabel(k)} ${pc[k]}`).join(" • ")}`}
          tag={v.photos.every((p) => p.approx) ? "تقريبي" : undefined}
          go={file}
        />
      ) : null}
      {v.cycles.map((c) => (
        <Line key={c.id} icon="shield-checkmark-outline" text={`تعقيم: ${c.device}${c.passed ? "" : " • فشلت"}`} go={() => router.push("/clinic/sterilization" as never)} />
      ))}
      {v.stock.map((m) => (
        <Line key={m.id} icon="cube-outline" text={`مخزون: ${itemName(m.itemId)} ${m.kind === "in" ? "+" : m.kind === "out" ? "−" : "="}${m.quantity}`} go={() => router.push("/clinic/inventory" as never)} />
      ))}
      {v.approxCount ? <Text style={{ fontSize: 12, color: Clr.mute, marginTop: 2 }}>«تقريبي»: سجل قديم نُسب لهذه الزيارة لأنه لنفس المريض ونفس اليوم.</Text> : null}
    </View>
  );
}
