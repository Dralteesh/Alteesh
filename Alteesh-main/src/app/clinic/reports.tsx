import { withAccess } from "@/hooks/useRole";
import { ReportsBento } from "@/components/bento/screens/ReportsBento";

function ReportsScreen() {
  return <ReportsBento />;
}

export default withAccess(ReportsScreen, "clinic_payments");
