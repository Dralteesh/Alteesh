import { Alert, View } from "react-native";
import { ClinicDocsPanel, ClinicIdentityPanel, ClinicOnly, ProcedureLogos } from "@/components/settings/AppearanceParts";
import { SettingsLink } from "@/components/settings/SettingsLink";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { SectionHeader as ClassicHeader } from "@/components/ui/EmptyState";
import { Field, FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useRole } from "@/hooks/useRole";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";
import { useClinicBento } from "@/hooks/useBento";
import { BBtn, BSectionTitle } from "@/components/bento/kit";
import { DesktopDiag } from "@/components/clinic/DesktopDiag";

/** عنوان قسم: bento أو كلاسيكي */
function SectionHeader({ title, bento }: { title: string; bento: boolean }) {
  return bento ? <BSectionTitle title={title} /> : <ClassicHeader title={title} />;
}

const REMINDER_OPTIONS = [0, 15, 30, 60, 120];

/**
 * إعدادات العيادة: العملة، هوية العيادة، ترويسة المستندات، شعارات الإجراءات في الخط الزمني،
 * تذكير المواعيد، واستيراد/حذف بيانات العيادة. (كانت موزّعة بين الإعدادات العامة والمظهر.)
 */
export default function ClinicSettingsScreen() {
  const s = useSettings();
  const bento = useClinicBento();
  const { can } = useRole();
  const canEdit = can("clinic_settings", true);
  const resetClinic = useClinic((c) => c.resetAll);
  return (
    <Screen
      title="إعدادات العيادة"
      subtitle="العملة، الهوية، المستندات، الشعارات، التذكير"
      back
      stats={[{ label: "العملة", value: s.currency || "—" }, { label: "التذكير", value: s.appointmentReminder === 0 ? "عند الموعد" : `${s.appointmentReminder} د` }]}
    >
      <Card>
        <ClinicOnly editable={canEdit}>
          <Field label="العملة" value={s.currency} onChangeText={(v) => s.update({ currency: v })} placeholder="ل.س أو $" />
        </ClinicOnly>
      </Card>

      <SectionHeader title="شكل شاشات العيادة" bento={bento} />
      <Card>
        <FieldRow label="اختر مظهر قسم العيادة (الرئيسية، المرضى، المالية، الأدوات وكل الشاشات)">
          <View className="flex-row flex-wrap gap-2">
            <Chip label="كلاسيكي" selected={s.clinicUi !== "bento"} color={Clr.good} onPress={() => s.update({ clinicUi: "classic" })} />
            <Chip label="بطاقات Bento" selected={s.clinicUi === "bento"} color={Clr.good} onPress={() => s.update({ clinicUi: "bento" })} />
          </View>
        </FieldRow>
        <Text className="text-xs text-muted">يتبدّل المظهر فورًا ويمكنك الرجوع للكلاسيكي في أي وقت؛ البيانات والمزايا نفسها في الاثنين.</Text>
      </Card>

      <SectionHeader title="هوية العيادة" bento={bento} />
      <Card>
        <ClinicIdentityPanel />
      </Card>

      <SectionHeader title="مستندات PDF (وصفة، فاتورة، كشف حساب...)" bento={bento} />
      <Card>
        <ClinicDocsPanel />
      </Card>

      <SectionHeader title="شعارات العيادة في الخط الزمني" bento={bento} />
      <ProcedureLogos />

      <SectionHeader title="التذكير" bento={bento} />
      <Card>
        <FieldRow label="تذكير مواعيد العيادة الخاصة قبل الموعد">
          <View className="flex-row flex-wrap gap-2">
            {REMINDER_OPTIONS.map((m) => (
              <Chip
                key={m}
                label={m === 0 ? "عند الموعد" : `${m} د`}
                selected={s.appointmentReminder === m}
                color={Clr.good}
                onPress={() => s.update({ appointmentReminder: m })}
              />
            ))}
          </View>
        </FieldRow>
      </Card>

      <SectionHeader title="رسائل المرضى" bento={bento} />
      <Card>
        <SettingsLink icon="logo-whatsapp" title="قوالب رسائل واتساب" hint="تذكير الموعد، التأكيد، المتبقي، الأقساط، الاستدعاء..." href="/wa-templates" last />
      </Card>

      <SectionHeader title="صيانة البيانات" bento={bento} />
      <Card>
        {can("clinic_payments") ? <SettingsLink icon="git-merge-outline" title="ربط الدفعات بالخطط" hint="إصلاح دفعات غير مربوطة بخطة" href="/clinic/link-payments" /> : null}
        {can("clinic_appointments") ? <SettingsLink icon="link-outline" title="ربط المواعيد بالخطة" hint="مواعيد قادمة قد تغطي بنودًا" href="/clinic/link-appts" /> : null}
        <SettingsLink icon="download-outline" title="استيراد ملف JSON" hint="من البرنامج السابق: معاينة ثم دمج دون حذف بياناتك" href="/clinic/import" last />
        <Text className="text-sm text-muted my-3">
          بيانات المرضى والمواعيد محفوظة على هذا الهاتف مشفّرة (مفتاحها في Keystore)، وتُزامَن مع حسابك عند تسجيل الدخول.
        </Text>
        {(() => {
          const confirmReset = () =>
            Alert.alert("حذف بيانات العيادة", "سيتم حذف المرضى والمواعيد والجلسات والدفعات نهائيًا.", [
              { text: "إلغاء", style: "cancel" },
              { text: "حذف", style: "destructive", onPress: resetClinic },
            ]);
          return bento ? (
            <BBtn label="حذف بيانات العيادة الخاصة" icon="trash-outline" variant="bad" flex={false} onPress={confirmReset} />
          ) : (
            <Button label="حذف بيانات العيادة الخاصة" variant="danger" icon="trash-outline" onPress={confirmReset} />
          );
        })()}
      </Card>
      <DesktopDiag />
      <Text className="text-xs text-muted mt-2 leading-5">الألوان والشعارات تُحفظ مع إعداداتك وتُزامَن مع حسابك.</Text>
    </Screen>
  );
}
