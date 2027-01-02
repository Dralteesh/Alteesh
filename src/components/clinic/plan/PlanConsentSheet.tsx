import { useState } from "react";
import { Alert, Linking, Switch, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { SignaturePad } from "@/components/ui/SignaturePad";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { buildDocCtx } from "@/lib/documents/docCtx";
import { todayISO } from "@/lib/common/dates";
import { waPhone } from "@/lib/patients/guardian";
import { sharePdf } from "@/lib/documents/pdf";
import { consentHtml } from "@/lib/documents/pdfHtml";
import { whatsappLink } from "@/lib/messaging/phone";
import { buildPlanConsent, CONSENT_STATE_LABEL, planConsentBody, planConsentState } from "@/lib/treatment/planConsent";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import type { Patient, TreatmentPlan } from "@/types";

/** موافقة المريض على الخطة والأسعار: توقيع/اعتماد، نسخة PDF أو واتساب، وخيار منع الدفعات قبلها */
export function PlanConsentSheet({ plan, patient, onClose }: { plan: TreatmentPlan | null; patient: Patient; onClose: () => void }) {
  const updatePlan = useClinic((s) => s.updatePlan);
  const clinicName = useSettings((s) => s.clinicName);
  const doctorName = useSettings((s) => s.doctorName);
  const currency = useSettings((s) => s.currency);
  const require = useSettings((s) => s.requirePlanConsent);
  const update = useSettings((s) => s.update);
  const [signing, setSigning] = useState(false);
  const [busy, setBusy] = useState(false);

  const st = plan ? planConsentState(plan) : "none";
  const fresh = plan ? planConsentBody(plan, patient, { clinic: clinicName, doctor: doctorName, currency }) : "";
  // الموافقة السارية تُعرض بنصّها المحفوظ؛ غير ذلك النص الحالي للخطة
  const body = plan && st === "valid" && plan.consent ? plan.consent.body : fresh;

  const approve = (signature?: { w: number; h: number; paths: string[] }) => {
    if (!plan) return;
    updatePlan(plan.id, { consent: buildPlanConsent(plan, fresh, todayISO(), currency, signature), ...(plan.status === "cancelled" ? {} : { status: "approved" }) });
  };

  const pdf = async () => {
    if (!plan) return;
    setBusy(true);
    const err = await sharePdf(consentHtml(buildDocCtx(), patient, `موافقة على خطة العلاج: ${plan.title}`, body, st === "valid" ? plan.consent?.signature : undefined), `موافقة-${plan.title}-${patient.name}`);
    setBusy(false);
    if (err) Alert.alert("PDF", err);
  };

  const wa = () => {
    const ph = waPhone(patient);
    if (!ph) return Alert.alert("واتساب", "لا يوجد رقم هاتف للمريض.");
    Linking.openURL(whatsappLink(ph, `${body}${clinicName ? `\n— ${clinicName}` : ""}`));
  };

  const color = st === "valid" ? Clr.good : st === "stale" ? Clr.bad : Clr.mute;

  return (
    <>
      <Sheet visible={!!plan} onClose={onClose} title="موافقة المريض على الخطة">
        <Text w="bold" className="mb-1" style={{ color }}>{CONSENT_STATE_LABEL[st]}</Text>
        {plan?.consent && st !== "none" ? (
          <Text className="text-xs text-muted mb-2">
            {st === "valid" ? `بتاريخ ${plan.consent.date}${plan.consent.signature ? " • موقّعة على الشاشة" : " • ورقية/شفهية"}` : `آخر موافقة كانت بتاريخ ${plan.consent.date} (إجمالي ${Math.round(plan.consent.total).toLocaleString("en-US")} ${plan.consent.currency})`}
          </Text>
        ) : null}
        <View className="rounded-xl bg-slate-50 border border-line p-3 mb-3">
          <Text className="text-sm" style={{ lineHeight: 22 }}>{body}</Text>
        </View>
        {st !== "valid" ? (
          <View className="gap-2 mb-2">
            <Button label="وقّع على الشاشة" icon="create-outline" type="private" onPress={() => setSigning(true)} />
            <Button label="اعتماد (وُقّعت ورقيًا/وافق شفهيًا)" icon="checkmark" variant="outline" onPress={() => approve()} />
          </View>
        ) : null}
        <View className="flex-row flex-wrap gap-2 mb-3">
          <Button small label="PDF" icon="document-text-outline" variant="outline" onPress={() => !busy && pdf()} />
          <Button small label="واتساب" icon="logo-whatsapp" variant="outline" onPress={wa} />
          {plan?.consent ? (
            <Button
              small
              label="إلغاء الموافقة"
              icon="close"
              variant="outline"
              onPress={() =>
                Alert.alert("إلغاء الموافقة", "تُمسح الموافقة المحفوظة وتحتاج موافقة جديدة.", [
                  { text: "رجوع", style: "cancel" },
                  { text: "إلغاء الموافقة", style: "destructive", onPress: () => plan && updatePlan(plan.id, { consent: undefined }) },
                ])
              }
            />
          ) : null}
        </View>
        <View className="flex-row items-center justify-between py-2 border-t border-line">
          <Text className="flex-1 text-sm">منع تسجيل الدفعات قبل موافقة المريض (لكل الخطط)</Text>
          <Switch value={require} onValueChange={(v) => update({ requirePlanConsent: v })} />
        </View>
        <Text className="text-xs text-muted">أي تعديل على بنود الخطة أو أسعارها أو خصمها أو أسنانها أو فترات راحتها يلغي الموافقة تلقائيًا. إنجاز البنود لا يلغيها.</Text>
      </Sheet>
      <SignaturePad
        visible={signing}
        title={`توقيع ${patient.name}`}
        onCancel={() => setSigning(false)}
        onSave={(sig) => {
          approve(sig);
          setSigning(false);
        }}
      />
    </>
  );
}
