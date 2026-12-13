import { Alert, View } from "react-native";
import { ClinicDocsPanel, ClinicIdentityPanel, ClinicOnly, ProcedureLogos } from "@/components/settings/AppearanceParts";
import { SettingsLink } from "@/components/settings/SettingsLink";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Field, FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { useRole } from "@/hooks/useRole";
import { useClinic } from "@/store/useClinic";
import { useSettings } from "@/store/useSettings";

const REMINDER_OPTIONS = [0, 15, 30, 60, 120];

/**
 * إعدادات العيادة: العملة، هوية العيادة، ترويسة المستندات، شعارات الإجراءات في الخط الزمني،
 * تذكير المواعيد، واستيراد/حذف بيانات العيادة. (كانت موزّعة بين الإعدادات العامة والمظهر.)
 */
export default function ClinicSettingsScreen() {
  const s = useSettings();
  const canEdit = useRole().can("clinic_settings", true);
  const resetClinic = useClinic((c) => c.resetAll);
  return (
    <Screen title="إعدادات العيادة" subtitle="العملة، الهوية، المستندات، الشعارات، التذكير" back>
      <Card>
        <ClinicOnly editable={canEdit}>
          <Field label="العملة" value={s.currency} onChangeText={(v) => s.update({ currency: v })} placeholder="ل.س أو $" />
        </ClinicOnly>
      </Card>

      <SectionHeader title="شكل شاشات العيادة" />
      <Card>
        <FieldRow label="اختر مظهر قسم العيادة (الرئيسية، المرضى، المالية، الأدوات وكل الشاشات)">
          <View className="flex-row flex-wrap gap-2">
            <Chip label="كلاسيكي" selected={s.clinicUi !== "bento"} color={Clr.good} onPress={() => s.update({ clinicUi: "classic" })} />
            <Chip label="بطاقات Bento" selected={s.clinicUi === "bento"} color={Clr.good} onPress={() => s.update({ clinicUi: "bento" })} />
          </View>
        </FieldRow>
        <Text className="text-xs text-muted">يتبدّل المظهر فورًا ويمكنك الرجوع للكلاسيكي في أي وقت؛ البيانات والمزايا نفسها في الاثنين.</Text>
      </Card>

      <SectionHeader title="هوية العيادة" />
      <Card>
        <ClinicIdentityPanel />
      </Card>

      <SectionHeader title="مستندات PDF (وصفة، فاتورة، كشف حساب...)" />
      <Card>
        <ClinicDocsPanel />
      </Card>

      <SectionHeader title="شعارات العيادة في الخط الزمني" />
      <ProcedureLogos />

      <SectionHeader title="التذكير" />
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

      <SectionHeader title="رسائل المرضى" />
      <Card>
        <SettingsLink icon="logo-whatsapp" title="قوالب رسائل واتساب" hint="تذكير الموعد، التأكيد، المتبقي، الأقساط، الاستدعاء..." href="/wa-templates" last />
      </Card>

      <SectionHeader title="البيانات" />
      <Card>
        <SettingsLink icon="download-outline" title="استيراد ملف JSON" hint="من البرنامج السابق: معاينة ثم دمج دون حذف بياناتك" href="/clinic/import" last />
        <Text className="text-sm text-muted my-3">
          بيانات المرضى والمواعيد محفوظة على هذا الهاتف مشفّرة (مفتاحها في Keystore)، وتُزامَن مع حسابك عند تسجيل الدخول.
        </Text>
        <Button
          label="حذف بيانات العيادة الخاصة"
          variant="danger"
          icon="trash-outline"
          onPress={() =>
            Alert.alert("حذف بيانات العيادة", "سيتم حذف المرضى والمواعيد والجلسات والدفعات نهائيًا.", [
              { text: "إلغاء", style: "cancel" },
              { text: "حذف", style: "destructive", onPress: resetClinic },
            ])
          }
        />
      </Card>
      <Text className="text-xs text-muted mt-2 leading-5">الألوان والشعارات تُحفظ مع إعداداتك وتُزامَن مع حسابك.</Text>
    </Screen>
  );
}
