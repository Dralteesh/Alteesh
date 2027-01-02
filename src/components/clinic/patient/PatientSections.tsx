import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button } from "@/components/ui/Button";
import { BSectionTitle } from "@/components/bento/kit";
import { usePlansOn } from "@/hooks/clinic/usePlansOn";
import { useRole } from "@/hooks/clinic/useRole";
import type { FileSuggest } from "@/lib/patients/fileSuggest";
import { PATH_TABLE } from "@/lib/account/permissions";

type Item = readonly [label: string, icon: Parameters<typeof Button>[0]["icon"], path: string];

/** أزرار تفتح شاشات المريض، بعد تصفيتها بالصلاحية. لا يظهر شيء إن لم يبقَ زر */
function Links({ title, items, patientId, extra }: { title?: string; items: Item[]; patientId: string; extra?: React.ReactNode }) {
  const router = useRouter();
  const { can } = useRole();
  const shown = items.filter(([, , path]) => {
    const need = (PATH_TABLE as Record<string, string>)[path];
    return !need || can(need as Parameters<typeof can>[0]);
  });
  if (!shown.length && !extra) return null;
  return (
    <View className="mb-3" style={{ gap: 6 }}>
      {title ? <BSectionTitle title={title} /> : null}
      <View className="flex-row flex-wrap gap-2">
        {shown.map(([label, icon, path]) => (
          <Button key={path} small label={label} icon={icon} variant="soft" onPress={() => router.push({ pathname: path as never, params: { patientId } })} />
        ))}
        {extra}
      </View>
    </View>
  );
}

/** «أقسام المريض» أعلى «نظرة»: التقويم واللثة والمخبر لمن يخصّه فقط، ومعها «إضافة ملف» لغيرها */
export function PatientSections({ patientId, files, onAddFile }: { patientId: string; files: FileSuggest; onAddFile?: () => void }) {
  const items: Item[] = [];
  if (files.ortho) items.push(["التقويم", "happy-outline", "/clinic/ortho"]);
  if (files.perio) items.push(["اللثة", "pulse-outline", "/clinic/perio"]);
  if (files.lab) items.push(["المخبر", "flask-outline", "/clinic/lab"]);
  return (
    <Links
      title="أقسام المريض"
      patientId={patientId}
      items={items}
      extra={onAddFile ? <Button small label="إضافة ملف" icon="add" variant="ghost" onPress={onAddFile} /> : undefined}
    />
  );
}

/** أعلى «الأسنان»: الخطة (إن كانت العيادة تستعملها) والفحوصات والتشخيصات */
export function ToothLinks({ patientId }: { patientId: string }) {
  const plansOn = usePlansOn();
  const { can } = useRole();
  const items: Item[] = [];
  if (plansOn) items.push(["خطة العلاج", "clipboard-outline", "/clinic/plan"]);
  items.push(["الفحوصات", "search-outline", "/clinic/exams"]);
  if (can("clinic_dental_exams")) items.push(["سجل التشخيصات", "list-outline", "/clinic/diagnosis"]);
  return <Links patientId={patientId} items={items} />;
}

/** أسفل «نظرة»: الموافقات والمستندات */
export function PatientPapers({ patientId }: { patientId: string }) {
  return (
    <View className="mt-3">
      <Links
        title="المستندات والموافقات"
        patientId={patientId}
        items={[
          ["الموافقات", "create-outline", "/clinic/consents"],
          ["المستندات", "document-text-outline", "/clinic/patient-docs"],
        ]}
      />
    </View>
  );
}
