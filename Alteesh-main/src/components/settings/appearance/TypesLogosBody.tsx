import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { AppIdentityPanel, ProcedureLogos, TypeColorsPanel } from "@/components/settings/AppearanceParts";

/** قسم «الأنواع والشعارات»: ألوان أنواع الدوام، اسم التطبيق وشعاره، شعارات الإجراءات في الخط الزمني */
export function TypesLogosBody() {
  return (
    <>
      <SectionHeader title="ألوان أنواع الدوام" />
      <Card>
        <TypeColorsPanel />
      </Card>
      <SectionHeader title="اسم التطبيق وشعاره" />
      <Card>
        <AppIdentityPanel />
      </Card>
      <SectionHeader title="شعارات العيادة في الخط الزمني" />
      <ProcedureLogos />
    </>
  );
}
