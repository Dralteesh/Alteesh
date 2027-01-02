import { RxBento } from "@/components/bento/screens/RxBento";
import { withAccess } from "@/hooks/clinic/useRole";
import { withDrawer } from "@/components/ui/DrawerFrame";

function PrescriptionForm() {
  return <RxBento />;
}

export default withDrawer(withAccess(PrescriptionForm, "clinic_prescriptions"));
