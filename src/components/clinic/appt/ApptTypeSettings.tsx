import { toast } from "@/store/ui/useToast";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useMemo } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { ALL_TYPE_KEYS, PATIENT_TYPES, toggleTypePatch, type PatientTypeKey } from "@/lib/patients/patientType";
import { toISO } from "@/lib/common/dates";
import { suggestCanalsText } from "@/lib/dental/endoCanals";
import { coopHint } from "@/lib/dental/pedoCare";
import { WIRE_SEQUENCE, wireProgress } from "@/lib/dental/orthoCare";
import { CROWN_STAGES, ENDO_STAGES, IMPLANT_STAGES, ORTHO_WORKS, PEDO_WORKS, remembered, typeTemplate } from "@/lib/patients/typeVisit";
import { useClinic } from "@/store/clinic/useClinic";
import { useExtras } from "@/store/clinic/useExtras";
import type { ApptExtra, Patient } from "@/types";
import { labHasPiece } from "@/lib/treatment/labFlow";
import { autoLabLink } from "@/lib/treatment/labLink";

import { visitStamp } from "@/lib/visit/visitStamp";
export { CROWN_STAGES, ENDO_STAGES, IMPLANT_STAGES, ORTHO_WORKS, PEDO_WORKS };

type Props = {
  patient: Patient;
  types: PatientTypeKey[];
  detected: PatientTypeKey[];
  extra: ApptExtra;
  onExtra: (patch: ApptExtra) => void;
  /** يضبط الإجراء والمدة عند اختيار مرحلة/عمل */
  onProcedure: (name: string, minutes?: number) => void;
  teeth: string[];
};

/** صف أنواع المريض + إعدادات النوع الفعّال داخل نموذج الموعد (تقويم/زرع/عصب/تيجان/أطفال) */
export function ApptTypeSettings({ patient, types, detected, extra, onExtra, onProcedure, teeth }: Props) {
  const updatePatient = useClinic((s) => s.updatePatient);
  const labOrders = useExtras((s) => s.labOrders);
  const addLab = useExtras((s) => s.addLab);
  const myLabs = labOrders.filter((l) => l.patientId === patient.id && l.status !== "fitted");
  const appointments = useClinic((s) => s.appointments);
  // د3: تعاون الطفل في آخر زيارة، يظهر عند حجز موعد جديد له
  const coopLine = types.includes("pedo") ? coopHint(appointments, patient.id) : null;
  // آخر اختيارات الطبيب وقوالب الزيارة: مشتقّة من المواعيد المنجزة (بلا تخزين جديد)
  const memOrtho = useMemo(() => remembered(appointments, "ortho", patient.id), [appointments, patient.id]);
  const memImplant = useMemo(() => remembered(appointments, "implant", patient.id), [appointments, patient.id]);
  const memEndo = useMemo(() => remembered(appointments, "endo", patient.id), [appointments, patient.id]);
  // هـ2: قياسات الأقنية المحفوظة للأسنان المختارة في الموعد (تُقترح بنقرة)
  const canalsSug = useMemo(() => suggestCanalsText(patient.endoCanals, teeth), [patient.endoCanals, teeth]);
  const templates = useMemo(() => types.map((k) => typeTemplate(k, appointments, patient.id)), [types, appointments, patient.id]);

  const toggle = (k: PatientTypeKey) =>
    updatePatient(patient.id, toggleTypePatch(patient, k, detected.includes(k), !types.includes(k)));

  const chips = (list: string[], cur: string | undefined, hex: string, pick: (v: string) => void) => (
    <View className="flex-row flex-wrap gap-2">
      {list.map((x) => (
        <Chip key={x} label={x} selected={cur === x} color={hex} onPress={() => pick(cur === x ? "" : x)} />
      ))}
    </View>
  );

  /** اقتراحات «آخر مرة» بنقرة، تظهر فقط للحقول الفارغة */
  const memRow = (hex: string, items: ({ label: string; apply: () => void } | false | undefined)[]) => {
    const shown = items.filter((x): x is { label: string; apply: () => void } => !!x);
    if (!shown.length) return null;
    return (
      <View className="flex-row flex-wrap gap-2 mb-2">
        {shown.map((x) => (
          <Chip key={x.label} label={x.label} color={hex} onPress={x.apply} />
        ))}
      </View>
    );
  };

  const quickLab = () => {
    const work = extra.crowns?.stage === "تركيب نهائي" ? "تاج" : "تاج زركون";
    addLab({
      patientId: patient.id,
      ...visitStamp(patient.id),
      work,
      tooth: teeth[0],
      sentOn: toISO(new Date()),
      status: "sent",
      paid: false,
      notes: "أُنشئ من نموذج الموعد",
      // هـ1: يحمل بند الخطة إن وُجد بند تاج/جسر وحيد مطابق للسنّ
      ...autoLabLink(useClinic.getState().plans, patient.id, teeth[0]),
    });
    toast(`طُلب «${work}»${teeth[0] ? ` للسن ${teeth[0]}` : ""}. أكمل بياناته من شاشة المخبر.`, "success");
  };

  const m = (k: PatientTypeKey) => PATIENT_TYPES[k];
  const set = <K extends keyof ApptExtra>(k: K, v: ApptExtra[K]) => onExtra({ [k]: v } as ApptExtra);

  return (
    <Card className="mt-3">
      <Text w="bold" className="mb-1">
        نوع المريض
      </Text>
      <Text className="text-xs text-muted mb-2">يُكتشف تلقائيًا من خطته وجلساته، وتستطيع تفعيله يدويًا لتظهر إعداداته هنا.</Text>
      <View className="flex-row flex-wrap gap-2">
        {ALL_TYPE_KEYS.map((k) => (
          <Chip key={k} label={m(k).label} selected={types.includes(k)} color={m(k).hex} onPress={() => toggle(k)} />
        ))}
      </View>

      {templates.length ? (
        <View className="mt-3 pt-3 border-t border-line">
          <Text w="semi" className="text-xs text-muted mb-2">
            قالب سريع: يملأ الإجراء والإعدادات من آخر زيارة، وتؤكّد ثم تحفظ
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {templates.map((tp) => (
              <Chip
                key={tp.type}
                label={`${tp.label} ›`}
                color={m(tp.type).hex}
                onPress={() => {
                  onExtra(tp.extra);
                  onProcedure(tp.procedure, tp.durationMin);
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      {types.includes("ortho") ? (
        <View className="mt-4 pt-3 border-t border-line">
          <Text w="bold" style={{ color: m("ortho").hex }} className="mb-2">
            تقويم
          </Text>
          <FieldRow label="العمل اليوم">
            {chips(ORTHO_WORKS, extra.ortho?.work, m("ortho").hex, (v) => {
              set("ortho", { ...extra.ortho, work: v || undefined });
              if (v) onProcedure(`تقويم - ${v}`, 20);
            })}
          </FieldRow>
          <Field label="السلك (اختياري)" value={extra.ortho?.wire ?? ""} onChangeText={(v) => set("ortho", { ...extra.ortho, wire: v || undefined })} placeholder="مثال: .016 NiTi" />
          <Field label="المطاطات (اختياري)" value={extra.ortho?.elastics ?? ""} onChangeText={(v) => set("ortho", { ...extra.ortho, elastics: v || undefined })} placeholder="مثال: صنف II يمين" />
          <FieldRow label="تسلسل الأسلاك">{chips(WIRE_SEQUENCE, WIRE_SEQUENCE.find((w) => w === extra.ortho?.wire), m("ortho").hex, (v) => set("ortho", { ...extra.ortho, wire: v || undefined }))}</FieldRow>
          {memRow(m("ortho").hex, [
            !!memOrtho.wire && !!wireProgress(memOrtho.wire)?.next && extra.ortho?.wire !== wireProgress(memOrtho.wire)?.next && { label: `السلك التالي: ${wireProgress(memOrtho.wire)!.next}`, apply: () => set("ortho", { ...extra.ortho, wire: wireProgress(memOrtho.wire)!.next }) },
            !extra.ortho?.wire && !!memOrtho.wire && { label: `آخر سلك: ${memOrtho.wire}`, apply: () => set("ortho", { ...extra.ortho, wire: memOrtho.wire }) },
            !extra.ortho?.elastics && !!memOrtho.elastics && { label: `آخر مطاطات: ${memOrtho.elastics}`, apply: () => set("ortho", { ...extra.ortho, elastics: memOrtho.elastics }) },
            !extra.ortho?.nextWeeks && !!memOrtho.nextWeeks && { label: `آخر فترة: ${memOrtho.nextWeeks} أسابيع`, apply: () => set("ortho", { ...extra.ortho, nextWeeks: memOrtho.nextWeeks }) },
          ])}
          <FieldRow label="الزيارة القادمة بعد">
            <View className="flex-row gap-2">
              {[4, 5, 6].map((w) => (
                <Chip key={w} label={`${w} أسابيع`} selected={extra.ortho?.nextWeeks === w} color={m("ortho").hex} onPress={() => set("ortho", { ...extra.ortho, nextWeeks: extra.ortho?.nextWeeks === w ? undefined : w })} />
              ))}
            </View>
          </FieldRow>
        </View>
      ) : null}

      {types.includes("implant") ? (
        <View className="mt-4 pt-3 border-t border-line">
          <Text w="bold" style={{ color: m("implant").hex }} className="mb-2">
            زرع
          </Text>
          <FieldRow label="المرحلة">
            {chips(IMPLANT_STAGES, extra.implant?.stage, m("implant").hex, (v) => {
              set("implant", { ...extra.implant, stage: v || undefined });
              if (v) onProcedure(`زرع - ${v}`, v === "جراحة" ? 90 : 45);
            })}
          </FieldRow>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Field label="نظام الزرعة" value={extra.implant?.system ?? ""} onChangeText={(v) => set("implant", { ...extra.implant, system: v || undefined })} />
            </View>
            <View className="flex-1">
              <Field label="القياس" value={extra.implant?.size ?? ""} onChangeText={(v) => set("implant", { ...extra.implant, size: v || undefined })} placeholder="4.1×10" />
            </View>
          </View>
          {extra.implant?.stage === "جراحة" ? (
            <Field label="رقم الدفعة Lot (للتتبّع)" value={extra.implant?.lot ?? ""} onChangeText={(v) => set("implant", { ...extra.implant, lot: v || undefined })} />
          ) : null}
          {memRow(m("implant").hex, [
            !extra.implant?.system && !!memImplant.system && { label: `آخر نظام: ${memImplant.system}`, apply: () => set("implant", { ...extra.implant, system: memImplant.system }) },
            !extra.implant?.size && !!memImplant.size && { label: `آخر قياس: ${memImplant.size}`, apply: () => set("implant", { ...extra.implant, size: memImplant.size }) },
          ])}
        </View>
      ) : null}

      {types.includes("endo") ? (
        <View className="mt-4 pt-3 border-t border-line">
          <Text w="bold" style={{ color: m("endo").hex }} className="mb-2">
            عصب
          </Text>
          <FieldRow label="المرحلة">
            {chips(ENDO_STAGES, extra.endo?.stage, m("endo").hex, (v) => {
              set("endo", { ...extra.endo, stage: v || undefined });
              if (v) onProcedure(`عصب - ${v}`, 60);
            })}
          </FieldRow>
          <Field label="القنوات / الطول العامل (اختياري)" value={extra.endo?.canals ?? ""} onChangeText={(v) => set("endo", { ...extra.endo, canals: v || undefined })} />
          {memRow(m("endo").hex, [
            !extra.endo?.canals && !!canalsSug && { label: `قياسات محفوظة: ${canalsSug}`, apply: () => set("endo", { ...extra.endo, canals: canalsSug! }) },
            !extra.endo?.canals && !canalsSug && !!memEndo.canals && { label: `آخر مرة: ${memEndo.canals}`, apply: () => set("endo", { ...extra.endo, canals: memEndo.canals }) },
          ])}
        </View>
      ) : null}

      {types.includes("crowns") ? (
        <View className="mt-4 pt-3 border-t border-line">
          <Text w="bold" style={{ color: m("crowns").hex }} className="mb-2">
            تيجان
          </Text>
          <FieldRow label="المرحلة">
            {chips(CROWN_STAGES, extra.crowns?.stage, m("crowns").hex, (v) => {
              set("crowns", { ...extra.crowns, stage: v || undefined });
              if (v) onProcedure(`تاج - ${v}`, 45);
            })}
          </FieldRow>
          {myLabs.length ? (
            myLabs.map((l) => (
              <View key={l.id} className="flex-row items-center gap-2 mb-1">
                <Ionicons name={labHasPiece(l.status) ? "checkmark-circle" : "time-outline"} size={18} color={labHasPiece(l.status) ? Clr.good : Clr.warn} />
                <Text className="text-sm flex-1">
                  {l.work}
                  {l.tooth ? ` • سن ${l.tooth}` : ""} — {labHasPiece(l.status) ? "وصل" : l.status === "impression" ? "انطباع" : "عند المخبر"}
                </Text>
              </View>
            ))
          ) : (
            <Text className="text-xs text-muted mb-1">لا طلبات مخبر مفتوحة لهذا المريض.</Text>
          )}
          <Pressable onPress={quickLab} className="self-start mt-1" hitSlop={8}>
            <Text w="semi" className="text-xs" style={{ color: TYPE_META.private.hex }}>
              + طلب مخبر سريع {teeth[0] ? `للسن ${teeth[0]}` : ""} ›
            </Text>
          </Pressable>
        </View>
      ) : null}

      {types.includes("pedo") ? (
        <View className="mt-4 pt-3 border-t border-line">
          <Text w="bold" style={{ color: m("pedo").hex }} className="mb-2">
            أطفال
          </Text>
          <FieldRow label="العمل">
            {chips(PEDO_WORKS, extra.pedo?.work, m("pedo").hex, (v) => {
              set("pedo", { work: v || undefined });
              if (v === "فلورايد" || v === "سدّ وقائي") onProcedure("فلورايد وسدّ وقائي", 20);
            })}
          </FieldRow>
          {coopLine ? <Text className="text-xs text-muted mt-2">{coopLine}</Text> : null}
        </View>
      ) : null}
    </Card>
  );
}
