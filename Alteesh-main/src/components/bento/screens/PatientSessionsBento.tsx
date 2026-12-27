import { View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { B } from "@/design/bento";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { QuickSession } from "@/components/clinic/QuickSession";
import { VisitDayToggle, useVisitGroups } from "@/components/clinic/VisitDayCard";
import { BBig, BBtn, BChip, BChipRow, BEmpty, BGrid, BListCard, BSectionTitle, BTile, BTileHead } from "@/components/bento/kit";
import { foreignLabel } from "@/lib/currency";
import { fmtDateShort } from "@/lib/dates";
import { fmtMoney, isMoneyHidden } from "@/lib/format";
import { deleteWithUndo } from "@/lib/undoDelete";
import { useClinic } from "@/store/useClinic";
import { useRole } from "@/hooks/useRole";
import type { MoneyTarget } from "@/components/clinic/EditMoneySheet";
import type { ClinicSession, Patient, Prescription } from "@/types";
import type { PatientMoney } from "@/components/clinic/patient/types";

import { OpenVisitLink } from "@/components/clinic/OpenVisitLink";
type Props = {
  patient: Patient;
  money: PatientMoney;
  currency: string;
  sessions: ClinicSession[];
  prescriptions: Prescription[];
  /** صلاحية الفحوصات والوصفات والموافقات */
  medical: boolean;
  onOpenSession: () => void;
  onEditMoney: (t: MoneyTarget) => void;
  onShareRx: (rxId: string) => void;
  onOpenPayments: () => void;
};

/** قسم «الجلسات» في ملف المريض بشكل bento — الجلسات، التسجيل السريع، الخطط والفحوصات والموافقات، الوصفات */
export function PatientSessionsBento({ patient, money, currency, sessions, prescriptions, medical, onOpenSession, onEditMoney, onShareRx, onOpenPayments }: Props) {
  const router = useRouter();
  const { can } = useRole();
  const removePrescription = useClinic((s) => s.removePrescription);
  const groups = useVisitGroups(sessions);
  const go = (pathname: string) => router.push({ pathname: pathname as never, params: { patientId: patient.id } });
  const owes = money.balance > 0;

  return (
    <View style={{ marginTop: 8, gap: 8 }}>
      <BBtn label="تسجيل جلسة" icon="add" big flex={false} onPress={onOpenSession} />
      <QuickSession patientId={patient.id} />

      {can("clinic_payments") ? (
      <BGrid>
        <BTile span={2} tone="blue" onPress={onOpenPayments} accessibilityLabel="المطلوب، افتح الدفعات">
          <BTileHead tone="blue" label="المطلوب" />
          <BBig tone="blue" size={15}>
            {fmtMoney(money.charged, currency)}
          </BBig>
        </BTile>
        <BTile span={2} tone="good" onPress={onOpenPayments} accessibilityLabel="المدفوع، افتح الدفعات">
          <BTileHead tone="good" label="المدفوع" />
          <BBig tone="good" size={15}>
            {fmtMoney(money.paid, currency)}
          </BBig>
        </BTile>
        <BTile span={2} tone={owes ? "bad" : "light"} onPress={onOpenPayments} accessibilityLabel="المتبقي، افتح الدفعات">
          <BTileHead tone={owes ? "bad" : "light"} label="المتبقي" />
          <BBig tone={owes ? "bad" : "light"} size={15}>
            {fmtMoney(Math.max(0, money.balance), currency)}
          </BBig>
        </BTile>
      </BGrid>
      ) : null}

      <BSectionTitle title="الجلسات" />
      {sessions.length === 0 ? (
        <BEmpty icon="note-pencil" title="لا جلسات مسجّلة" hint="سجّل كل علاج مع تكلفته لتُحسب الذمم تلقائيًا" actionLabel="تسجيل أول جلسة" onAction={onOpenSession} />
      ) : (
        <BListCard>
          {sessions.map((s, i) => (
            <View
              key={s.id}
              style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, minHeight: 52, paddingVertical: 8, borderBottomWidth: i === sessions.length - 1 ? 0 : 1, borderBottomColor: B.line2 }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text w="bold" numberOfLines={2} style={{ fontSize: 15, color: B.ink, lineHeight: 22 }}>
                  {s.procedure}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 13, color: B.muted, lineHeight: 20 }}>
                  {fmtDateShort(s.date)}
                  {s.tooth ? ` • السن ${s.tooth}` : ""}
                </Text>
                {s.notes ? (
                  <Text numberOfLines={4} style={{ fontSize: 13, color: B.ink, lineHeight: 20, marginTop: 2 }}>
                    {s.notes}
                  </Text>
                ) : null}
                <VisitDayToggle session={s} sessions={sessions} first={!!groups.get(s.id)?.first} />
              </View>
              <View style={{ alignItems: "flex-end", gap: 2 }}>
                <Text w="bold" numberOfLines={1} style={{ fontSize: 14, color: B.ink }}>
                  {fmtMoney(s.cost, currency)}
                </Text>
                {s.foreign ? (
                  <Text numberOfLines={1} style={{ fontSize: 12, color: B.muted }}>
                    {foreignLabel(s.foreign)}
                  </Text>
                ) : null}
                {isMoneyHidden() ? null : <Pressable
                  onPress={() => onEditMoney({ kind: "session", id: s.id })}
                  accessibilityLabel="تعديل الجلسة"
                  hitSlop={8}
                  style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="create-outline" size={20} color={B.muted} />
                </Pressable>}
              </View>
            </View>
          ))}
        </BListCard>
      )}

      <BSectionTitle title="الفحص والتخطيط" />
      <BChipRow>
        <BChip label="خطط العلاج" onPress={() => go("/clinic/plan")} />
        {medical ? <BChip label="الفحوصات والتشخيص" onPress={() => go("/clinic/exams")} /> : null}
        {medical ? <BChip label="سجل التشخيصات" onPress={() => go("/clinic/diagnosis")} /> : null}
        {medical ? <BChip label="الموافقات" onPress={() => go("/clinic/consents")} /> : null}
      </BChipRow>

      {medical ? (
        <>
          <BSectionTitle title="الوصفات" />
          <BBtn label="وصفة جديدة" icon="document-text" flex={false} onPress={() => go("/clinic/prescription-form")} />
          {prescriptions.length === 0 ? (
            <BEmpty icon="pills" title="لا وصفات" hint="أضف وصفة وشاركها مع المريض" />
          ) : (
            prescriptions.map((rx) => (
              <BListCard key={rx.id}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 4 }}>
                  <Text w="bold" style={{ fontSize: 15, color: B.ink }}>
                    {fmtDateShort(rx.date)}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 4 }}>
                    <BBtn icon="share-social" variant="text" flex={false} accessibilityLabel="مشاركة الوصفة" onPress={() => onShareRx(rx.id)} />
                    <BBtn
                      icon="trash-outline"
                      variant="text"
                      flex={false}
                      accessibilityLabel="حذف الوصفة"
                      onPress={() => deleteWithUndo(useClinic, "prescriptions", rx.id, () => removePrescription(rx.id), "حُذفت الوصفة")}
                    />
                  </View>
                </View>
                {rx.lines.map((l, i) => (
                  <View key={i} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: B.line2 }}>
                    <Text w="semi" style={{ fontSize: 14, color: B.ink }}>
                      {i + 1}. {l.drug}
                    </Text>
                    {l.dosage ? <Text style={{ fontSize: 13, color: B.muted, lineHeight: 20 }}>{l.dosage}</Text> : null}
                  </View>
                ))}
                {rx.notes ? (
                  <Text style={{ fontSize: 13, color: B.ink, lineHeight: 20, paddingVertical: 6 }}>ملاحظات: {rx.notes}</Text>
                ) : null}
              <OpenVisitLink patientId={patient.id} sessionId={rx.sessionId} />
              </BListCard>
            ))
          )}
        </>
      ) : null}
    </View>
  );
}
