import { InvoicesBento } from "@/components/bento/screens/InvoicesBento";
import { withAccess } from "@/hooks/clinic/useRole";

function InvoicesScreen() {
  return <InvoicesBento />;
}

export default withAccess(InvoicesScreen, "clinic_invoices");
