import { ExpensesBento } from "@/components/bento/screens/ExpensesBento";
import { withAccess } from "@/hooks/useRole";

function ExpensesScreen() {
  return <ExpensesBento />;
}

export default withAccess(ExpensesScreen, "clinic_expenses");
