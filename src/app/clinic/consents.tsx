import { Clr } from "@/design/ui";
import { deleteWithUndo } from "@/lib/undoDelete";
import { buildDocCtx } from "@/lib/docCtx";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useRef, useState } from "react";
import { Alert, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { SignaturePad } from "@/components/ui/SignaturePad";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { CONSENT_TEMPLATES, fillConsent } from "@/lib/consents";
import { consentSigner } from "@/lib/guardian";
import { fmtDateShort, todayISO } from "@/lib/dates";
import { sharePdf } from "@/lib/pdf";
import { consentHtml, type DocCtx } from "@/lib/pdfHtml";
import type { ConsentRecord } from "@/types/extras";
import { useClinic } from "@/store/useClinic";
import { useExtras } from "@/store/useExtras";
import { useSettings } from "@/store/useSettings";
import { withAccess } from "@/hooks/useRole";
import { useClinicBento } from "@/hooks/useBento";
import { BChip, BChipRow, BEmpty, BPill, BTile, BTileHead } from "@/components/bento/kit";
import { B, toneAt } from "@/design/bento";

import { visitStamp } from "@/lib/visitStamp";
/** نماذج الموافقة المستنيرة: اختر نموذجًا، عدّل نصه، احفظه وصدّره PDF للتوقيع */
function ConsentsScreen() {
  const { patientId, template } = useLocalSearchParams<{ patientId: string; template?: string }>();
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const all = useExtras((s) => s.consents);
  const add = useExtras((s) => s.addConsent);
  const update = useExtras((s) => s.updateConsent);
  const remove = useExtras((s) => s.removeConsent);
  const clinicName = useSettings((s) => s.clinicName);
  const clinicLogo = useSettings((s) => s.clinicLogo);
  const doctorName = useSettings((s) => s.doctorName);
  const currency = useSettings((s) => s.currency);
  const green = TYPE_META.private.hex;
  const bento = useClinicBento();

  const [pick, setPick] = useState(false);
  const [draft, setDraft] = useState<{ templateId: string; title: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [signingId, setSigningId] = useState<string | null>(null);

  // د2: «جهّز الموافقة» من بدء الزيارة يفتح مسودة القالب المطلوب مباشرة (مرة واحدة)
  const preopened = useRef(false);
  useEffect(() => {
    if (preopened.current || !template || !patient) return;
    const t = CONSENT_TEMPLATES.find((x) => x.id === template);
    preopened.current = true;
    if (t) setDraft({ templateId: t.id, title: t.title, body: fillConsent(t, patient, { clinic: clinicName, doctor: doctorName }) });
  }, [template, patient, clinicName, doctorName]);

  if (!patient) return <Screen title="الموافقات" back><Text className="text-muted">المريض غير موجود.</Text></Screen>;
  const list = all.filter((c) => c.patientId === patient.id).sort((a, b) => b.createdAt - a.createdAt);
  const ctx = (): DocCtx => buildDocCtx();

  const iconBtn = { width: 44, height: 44, alignItems: "center", justifyContent: "center" } as const;
  const removeConsent = (c: ConsentRecord) =>
    c.signed
      ? Alert.alert("حذف", "النموذج موقَّع. حذفه نهائيًا؟", [
          { text: "إلغاء", style: "cancel" },
          { text: "حذف", style: "destructive", onPress: () => remove(c.id) },
        ])
      : deleteWithUndo(useExtras, "consents", c.id, () => remove(c.id), "حُذف النموذج");

  const print = async (title: string, body: string, signature?: ConsentRecord["signature"]) => {
    setBusy(true);
    const err = await sharePdf(consentHtml(ctx(), patient, title, body, signature), `${title}-${patient.name}`);
    setBusy(false);
    if (err) Alert.alert("PDF", err);
  };

  return (
    <Screen
      title="نماذج الموافقة"
      subtitle={patient.name}
      back
      stats={[{ label: "النماذج", value: list.length }, { label: "بانتظار التوقيع", value: list.filter((c) => !c.signed).length }]}
      cta={bento ? { label: "نموذج جديد", onPress: () => setPick(true), icon: "add" } : undefined}
    >
      {bento ? (
        list.length === 0 ? (
          <BEmpty icon="docs" title="لا نماذج بعد" hint="أنشئ نموذج موافقة وصدّره PDF ليوقّعه المريض" />
        ) : (
          list.map((c, i) => {
            const t = toneAt(i);
            return (
              <BTile key={c.id} tone={t}>
                <BTileHead label={c.title} icon="docs" tone={t} />
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ fontSize: 12, color: B.muted }}>{fmtDateShort(c.date)}</Text>
                  <BPill label={c.signed ? "موقَّع" : "بانتظار التوقيع"} tone={c.signed ? "good" : "warn"} />
                </View>
                <BChipRow>
                  <BChip label="PDF" onPress={() => !busy && print(c.title, c.body, c.signature)} />
                  <BChip label="وقّع على الشاشة" onPress={() => setSigningId(c.id)} />
                  <BChip label={c.signed ? "إلغاء التوقيع" : "تم التوقيع"} onPress={() => update(c.id, { signed: !c.signed, ...(c.signed ? { signature: undefined } : {}) })} />
                  <Pressable accessibilityLabel="حذف النموذج" style={iconBtn} onPress={() => removeConsent(c)}>
                    <Ionicons name="trash-outline" size={20} color={B.badInk} />
                  </Pressable>
                </BChipRow>
              </BTile>
            );
          })
        )
      ) : (
      <>
      <Button label="نموذج جديد" icon="add" type="private" onPress={() => setPick(true)} />
      <View className="mt-3">
        {list.length === 0 ? (
          <EmptyState icon="document-text-outline" title="لا نماذج بعد" hint="أنشئ نموذج موافقة وصدّره PDF ليوقّعه المريض" />
        ) : (
          list.map((c) => (
            <Card key={c.id} className="mb-2">
              <View className="flex-row items-start justify-between">
                <View className="flex-1">
                  <Text w="bold">{c.title}</Text>
                  <Text className="text-xs text-muted">{fmtDateShort(c.date)}</Text>
                </View>
                <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: c.signed ? Clr.goodBg : Clr.warnBg }}>
                  <Text w="semi" className="text-sm" style={{ color: c.signed ? Clr.goodInk : Clr.warnInk }}>
                    {c.signed ? "موقَّع" : "بانتظار التوقيع"}
                  </Text>
                </View>
              </View>
              <View className="flex-row flex-wrap gap-2 mt-3">
                <Chip label="PDF" icon="share-outline" color={green} onPress={() => !busy && print(c.title, c.body, c.signature)} />
                <Chip label="وقّع على الشاشة" icon="create-outline" color={green} onPress={() => setSigningId(c.id)} />
                <Chip label={c.signed ? "إلغاء التوقيع" : "تم التوقيع"} icon="checkmark" onPress={() => update(c.id, { signed: !c.signed, ...(c.signed ? { signature: undefined } : {}) })} />
                <Pressable
                  hitSlop={8}
                  className="justify-center"
                  onPress={() =>
                    c.signed
                      ? Alert.alert("حذف", "النموذج موقَّع. حذفه نهائيًا؟", [
                          { text: "إلغاء", style: "cancel" },
                          { text: "حذف", style: "destructive", onPress: () => remove(c.id) },
                        ])
                      : deleteWithUndo(useExtras, "consents", c.id, () => remove(c.id), "حُذف النموذج")
                  }
                >
                  <Ionicons name="trash-outline" size={18} color={Clr.faint} />
                </Pressable>
              </View>
            </Card>
          ))
        )}
      </View>

      </>
      )}

      <SignaturePad
        visible={!!signingId}
        title={`توقيع ${consentSigner(patient).isGuardian ? consentSigner(patient).label + " " + consentSigner(patient).name : patient.name}`}
        onCancel={() => setSigningId(null)}
        onSave={(sig) => {
          if (signingId) update(signingId, { signature: sig, signed: true });
          setSigningId(null);
        }}
      />

      <Sheet visible={pick} onClose={() => setPick(false)} title="اختر النموذج">
        {CONSENT_TEMPLATES.map((t) => (
          <Pressable
            key={t.id}
            className="py-3.5 border-b border-line"
            onPress={() => {
              setPick(false);
              setDraft({ templateId: t.id, title: t.title, body: fillConsent(t, patient, { clinic: clinicName, doctor: doctorName }) });
            }}
          >
            <Text w="semi">{t.title}</Text>
          </Pressable>
        ))}
      </Sheet>

      <Sheet visible={!!draft} onClose={() => setDraft(null)} title={draft?.title ?? ""}>
        <Text className="text-xs text-muted mb-2">راجع النص وعدّله إن لزم قبل الحفظ.</Text>
        <Field value={draft?.body ?? ""} onChangeText={(v) => setDraft((d) => (d ? { ...d, body: v } : d))} multiline style={{ minHeight: 260, textAlignVertical: "top" }} />
        <Button
          label="حفظ"
          icon="checkmark"
          type="private"
          onPress={() => {
            if (!draft) return;
            add({ patientId: patient.id, templateId: draft.templateId, title: draft.title, body: draft.body, date: todayISO(), signed: false, ...visitStamp(patient.id) });
            setDraft(null);
          }}
        />
        <View className="h-2" />
        <Button label="حفظ وتصدير PDF" icon="share-outline" variant="soft" type="private" onPress={() => {
          if (!draft) return;
          add({ patientId: patient.id, templateId: draft.templateId, title: draft.title, body: draft.body, date: todayISO(), signed: false, ...visitStamp(patient.id) });
          const d = draft;
          setDraft(null);
          print(d.title, d.body);
        }} />
      </Sheet>
    </Screen>
  );
}

export default withAccess(ConsentsScreen, "clinic_consents");
