import { View } from "react-native";
import { useRouter } from "expo-router";
import { Pressable } from "@/components/ui/Press";
import { TYPE_META } from "@/constants/shiftTypes";
import { PatientStatusHeader } from "@/components/clinic/PatientStatusHeader";
import { PatientTypePanel } from "@/components/clinic/PatientTypePanel";
import { NextStepBar } from "@/components/clinic/NextStepBar";
import { openItems } from "@/lib/clinicLink";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { statusMetaOf } from "@/lib/apptConfirm";
import { fmtDateShort, fmtTime } from "@/lib/dates";
import { fmtMoney, isMoneyHidden } from "@/lib/format";
import { copyText } from "@/lib/nativeExtras";
import { useClinic } from "@/store/useClinic";
import type { Appointment, Patient } from "@/types";
import type { PatientMoney } from "./types";
import { BBig, BBtn, BGrid, BSub, BTile, BTileHead } from "@/components/bento/kit";

type Props = {
  patient: Patient;
  money: PatientMoney;
  currency: string;
  appts: Appointment[];
  nextAppt?: Appointment;
  rwPat: boolean;
  rwAppt: boolean;
  hasOrtho: boolean;
  hasPerio: boolean;
  hasLab: boolean;
  /** يوجد ملف مناسب لإجراءات المريض يمكن إضافته (وإلا يُخفى الزر) */
  canAddFile: boolean;
  toothCount: number;
  onAddFile: () => void;
  onDelete: () => void;
};

export function OverviewSection({ patient, money, currency, appts, nextAppt, rwPat, rwAppt, hasOrtho, hasPerio, hasLab, canAddFile, toothCount, onAddFile, onDelete }: Props) {
  const router = useRouter();
  const allPlans = useClinic((s) => s.plans);
  const updatePatient = useClinic((s) => s.updatePatient);

  const age = patient.birthYear ? new Date().getFullYear() - patient.birthYear : null;
  const gender = patient.gender === "male" ? "ذكر" : patient.gender === "female" ? "أنثى" : "—";
  const infoSummary = [patient.phone ? `الهاتف ${patient.phone}` : null, age !== null ? `العمر ${age}` : null].filter(Boolean).join(" • ");
  const apptSummary = appts.length === 0 ? "لا مواعيد" : `${appts.length} موعد${nextAppt ? ` • القادم ${fmtDateShort(nextAppt.date)}` : ""}`;

  const bookPlan = () => {
    const o = openItems(allPlans, patient.id);
    router.push({
      pathname: "/clinic/appointment-form",
      params: { patientId: patient.id, planItemIds: o.map((x) => x.item.id).join(","), teeth: [...new Set(o.flatMap((x) => (x.item.teeth ?? (x.item.tooth ? [x.item.tooth] : []))))].join(","), procedure: o[0].item.procedure },
    });
  };
  const planItems = allPlans.filter((p) => p.patientId === patient.id).flatMap((p) => p.items);
  const canBookPlan = rwAppt && openItems(allPlans, patient.id).length > 0;
  const files = [
    { l: "التقويم", h: "/clinic/ortho", on: hasOrtho },
    { l: "اللثة", h: "/clinic/perio", on: hasPerio },
    { l: "المخبر", h: "/clinic/lab", on: hasLab },
  ].filter((x) => x.on);

  return (
    <View className="mt-4">
      {/* 1) الملخص: ما تحتاجه كل زيارة */}
      <PatientStatusHeader patientId={patient.id} />
      {rwAppt ? <NextStepBar patient={patient} onBookPlan={bookPlan} /> : null}
      {(
        <View style={{ marginTop: 8, gap: 8 }}>
          <BGrid>
            {isMoneyHidden() ? null : (
            <BTile span={3} tone="blue">
              <BTileHead tone="blue" icon="wallet" label="المتبقي" />
              <BBig tone="blue">{fmtMoney(money.balance, currency)}</BBig>
              <BSub tone="blue" size={12}>{`المستحق ${fmtMoney(money.charged, currency)}\nالمدفوع ${fmtMoney(money.paid, currency)}`}</BSub>
            </BTile>
            )}
            <BTile span={3} tone="beige">
              <BTileHead tone="beige" icon="report" label="خطة العلاج" />
              <BBig tone="beige">{planItems.length ? `${planItems.filter((i) => i.done).length} من ${planItems.length}` : "لا بنود"}</BBig>
              <BSub tone="beige" size={12}>بنود منفّذة</BSub>
              {canBookPlan ? <BBtn label="احجز للبنود" variant="soft" flex={false} onPress={bookPlan} accessibilityLabel="احجز موعدًا لبنود الخطة" /> : null}
            </BTile>
            {files.map((x) => (
              <BTile key={x.h} span={3} tone="light" onPress={() => router.push({ pathname: x.h as never, params: { patientId: patient.id } })} accessibilityLabel={x.l}>
                <BTileHead icon="docs" label="ملف" />
                <BBig size={16}>{x.l}</BBig>
              </BTile>
            ))}
            {rwPat && canAddFile ? (
              <BTile span={3} tone="light" onPress={onAddFile} accessibilityLabel="إضافة ملف">
                <BTileHead icon="patient-plus" label="التقويم واللثة والمخبر" />
                <BBig size={16}>إضافة ملف</BBig>
              </BTile>
            ) : null}
          </BGrid>
          {patient.notes ? (
            <BTile tone="beige">
              <BSub tone="beige" size={12}>ملاحظات</BSub>
              <BSub tone="beige" numberOfLines={20}>{patient.notes}</BSub>
            </BTile>
          ) : null}
        </View>
      )}

      {/* 2) التفاصيل: أقسام تُطوى (لا شيء محذوف) */}
      {/* أقسام التقويم/الزرع/العصب/التيجان/الأطفال تظهر وحدها بحسب إجراءات المريض وعمره، بلا تبويب «نوع المريض» */}
      {rwPat ? <PatientTypePanel patientId={patient.id} /> : null}

      <CollapsibleSection title="المواعيد" summary={apptSummary}>
        {() => appts.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title="لا مواعيد"
            actionLabel={rwAppt ? "حجز موعد" : undefined}
            onAction={rwAppt ? () => router.push({ pathname: "/clinic/appointment-form", params: { patientId: patient.id } }) : undefined}
          />
        ) : (
          appts.slice(0, 8).map((a) => {
            const st = statusMetaOf(a);
            return (
              <Pressable
                key={a.id}
                onPress={rwAppt ? () => router.push({ pathname: "/clinic/appointment-form", params: { id: a.id } }) : undefined}
                className="flex-row items-center justify-between bg-surface border border-line rounded-2xl px-4 py-3 mb-2"
              >
                <View>
                  <Text w="semi">{a.procedure}</Text>
                  <Text className="text-xs text-muted">
                    {fmtDateShort(a.date)} • {fmtTime(a.startTime)}
                  </Text>
                </View>
                <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: st.soft }}>
                  <Text w="semi" className="text-xs" style={{ color: st.hex }}>
                    {st.label}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </CollapsibleSection>

      <CollapsibleSection title="معلومات المريض" summary={infoSummary || "الهاتف والعمر والجنس والحالة"}>
        {() => (
        <Card>
          <View className="flex-row flex-wrap gap-x-6 gap-y-2">
            <Text className="text-sm text-muted">الهاتف: <Text w="semi">{patient.phone || "—"}</Text></Text>
            <Text className="text-sm text-muted">
              العمر: <Text w="semi">{age ?? "—"}</Text>
            </Text>
            <Text className="text-sm text-muted">
              الجنس: <Text w="semi">{gender}</Text>
            </Text>
            <Text className="text-sm text-muted">أسنان مسجّلة: <Text w="semi">{toothCount}</Text></Text>
          </View>
          <View className="flex-row flex-wrap gap-2 mt-3">
            {patient.phone ? <Button small variant="ghost" icon="copy-outline" label="نسخ الرقم" onPress={() => copyText(patient.phone!, "الرقم")} /> : null}
            <Button
              small
              variant="ghost"
              icon="copy-outline"
              label="نسخ ملخص الرصيد"
              onPress={() => copyText(`${patient.name}${isMoneyHidden() ? "" : `\nالمتبقي: ${fmtMoney(money.balance, currency)}`}`, "الملخص")}
            />
          </View>
          <View className="mt-3">
            <Chip
              label={patient.status === "active" ? "قيد المعالجة — اضغط لإنهاء العلاج" : "أنهى العلاج — اضغط لإعادة التفعيل"}
              icon="swap-horizontal"
              selected={patient.status === "active"}
              color={TYPE_META.private.hex}
              onPress={() => updatePatient(patient.id, { status: patient.status === "active" ? "finished" : "active" })}
            />
          </View>
        </Card>
        )}
      </CollapsibleSection>

      <View className="mt-4 flex-row gap-2">
        <View className="flex-1">
          <Button
            label="مستندات PDF"
            icon="document-text"
            variant="soft"
            type="private"
            onPress={() => router.push({ pathname: "/clinic/patient-docs", params: { patientId: patient.id } })}
          />
        </View>
        {rwPat ? (
          <View className="flex-1">
            <Button label="حذف المريض" variant="danger" icon="trash-outline" onPress={onDelete} />
          </View>
        ) : null}
      </View>
    </View>
  );
}
