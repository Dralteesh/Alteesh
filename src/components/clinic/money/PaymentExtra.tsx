import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { sharePhoto } from "@/lib/patients/patientPhotos";
import { useClinic } from "@/store/clinic/useClinic";
import { toast } from "@/store/ui/useToast";
import type { Payment } from "@/types";

/** حالة الدفعة وإيصالها تحت صف الدفعة */
export function PaymentExtra({ payment }: { payment: Payment }) {
  const updatePayment = useClinic((s) => s.updatePayment);
  if (!payment.status && !payment.receiptId) return null;
  return (
    <View className="flex-row flex-wrap gap-2 mt-1">
      {payment.status ? <Button small variant="outline" label="بانتظار التأكيد — أكّدها" onPress={() => updatePayment(payment.id, { status: undefined })} /> : null}
      {payment.receiptId ? (
        <Button
          small
          variant="outline"
          icon="receipt-outline"
          label="صورة الإيصال"
          onPress={async () => {
            const err = await sharePhoto(payment.receiptId!);
            if (err) toast(err, "warn");
          }}
        />
      ) : null}
    </View>
  );
}
