import { useLocalSearchParams } from "expo-router";
import { PatientView } from "@/components/clinic/patient/PatientView";
import { withAccess } from "@/hooks/clinic/useRole";

/** ملف المريض (شاشة كاملة). المحتوى كله في PatientView ليُضمَّن أيضًا في شاشة المرضى المقسومة على ويندوز */
function PatientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PatientView id={id} />;
}

export default withAccess(PatientScreen, "clinic_patients");
