import { Alert, Switch, View } from "react-native";
import { ClinicDocsPanel, ClinicIdentityPanel, ClinicOnly, ProcedureLogos } from "@/components/settings/AppearanceParts";
import { SettingsLink } from "@/components/settings/SettingsLink";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Field, FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useRole } from "@/hooks/clinic/useRole";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { BBtn, BSectionTitle } from "@/components/bento/kit";
import { DesktopDiag } from "@/components/clinic/tools/DesktopDiag";

/** عنوان قسم */
function SectionHeader({ title, bento }: { title: string; bento: boolean }) {
  return <BSectionTitle title={title} />;
}

const REMINDER_OPTIONS = [0, 15, 30, 60, 120];

/**
 * إعدادات العيادة: العملة، هوية العيادة، ترويسة المستندات، شعارات الإجراءات في الخط الزمني،
 * تذكير المواعيد، واستيراد/حذف بيانات العيادة. (كانت موزّعة بين الإعدادات العامة والمظهر.)
 */
export default function ClinicSettingsScreen() {
  const s = useSettings();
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

      <SectionHeader title="خطة العلاج" bento={true} />
      <Card>
        <ClinicOnly editable={canEdit}>
          <View className="flex-row items-center gap-3">
            <View className="flex-1">
              <Text w="semi">تقسيم العلاج إلى بنود</Text>
              <Text className="text-xs text-muted leading-5">أطفئه إن كانت عيادتك لا تعتمد خطة ببنود: تختفي من ملف المريض والحجز وإنهاء الزيارة، وتُكتب كلفة الزيارة مباشرة. لا يُحذف شيء.</Text>
            </View>
            <Switch accessibilityLabel="تقسيم العلاج إلى بنود" value={s.usePlans !== false} onValueChange={(v) => s.update({ usePlans: v })} />
          </View>
        </ClinicOnly>
      </Card>

      <SectionHeader title="هوية العيادة" bento={true} />
      <Card>
        <ClinicIdentityPanel />
      </Card>

      <SectionHeader title="مستندات PDF (وصفة، فاتورة، كشف حساب...)" bento={true} />
      <Card>
        <ClinicDocsPanel />
      </Card>

      <SectionHeader title="شعارات العيادة في الخط الزمني" bento={true} />
      <ProcedureLogos />

      <SectionHeader title="التذكير" bento={true} />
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

      <SectionHeader title="رسائل المرضى" bento={true} />
      <Card>
        <SettingsLink icon="logo-whatsapp" title="قوالب رسائل واتساب" hint="تذكير الموعد، التأكيد، المتبقي، الأقساط، الاستدعاء..." href="/wa-templates" last />
      </Card>

      <SectionHeader title="صيانة البيانات" bento={true} />
      <Card>
        {s.usePlans !== false && can("clinic_payments") ? <SettingsLink icon="git-merge-outline" title="ربط الدفعات بالخطط" hint="إصلاح دفعات غير مربوطة بخطة" href="/clinic/link-payments" /> : null}
        {s.usePlans !== false && can("clinic_appointments") ? <SettingsLink icon="link-outline" title="ربط المواعيد بالخطة" hint="مواعيد قادمة قد تغطي بنودًا" href="/clinic/link-appts" /> : null}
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
          return (
            <BBtn label="حذف بيانات العيادة الخاصة" icon="trash-outline" variant="bad" flex={false} onPress={confirmReset} />
          );
        })()}
      </Card>
      <DesktopDiag />
      <Text className="text-xs text-muted mt-2 leading-5">الألوان والشعارات تُحفظ مع إعداداتك وتُزامَن مع حسابك.</Text>
    </Screen>
  );
}
