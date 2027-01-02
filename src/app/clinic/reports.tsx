import { withAccess } from "@/hooks/clinic/useRole";
import { ReportsBento } from "@/components/bento/screens/ReportsBento";

function ReportsScreen() {
  return <ReportsBento />;
}

export default withAccess(ReportsScreen, "clinic_payments");
