import { InstallmentsBento } from "@/components/bento/screens/InstallmentsBento";
import { buildItems } from "@/lib/money/installments";
import { withAccess } from "@/hooks/clinic/useRole";

function InstallmentsScreen() {
  return <InstallmentsBento buildItems={buildItems} />;
}

export default withAccess(InstallmentsScreen, "clinic_install_plans");
