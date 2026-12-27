import { InstallmentsBento } from "@/components/bento/screens/InstallmentsBento";
import { buildItems } from "@/lib/installments";
import { withAccess } from "@/hooks/useRole";

function InstallmentsScreen() {
  return <InstallmentsBento buildItems={buildItems} />;
}

export default withAccess(InstallmentsScreen, "clinic_install_plans");
