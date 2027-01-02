import { Pressable } from "@/components/ui/Press";
import { View } from "react-native";
import { useExtras } from "@/store/clinic/useExtras";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { fmtMoneyP } from "@/lib/security/privacy";
import { packageItems } from "@/lib/money/planFinance";
import { priceForProcedure } from "@/lib/treatment/clinicLink";
import { type TreatmentPackage } from "@/types/extras";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";

export function PackageSheet({ planId, patientId, onClose }: { planId: string | null; patientId: string; onClose: () => void }) {
  const currency = useSettings((s) => s.currency);
  const packages = useExtras((s) => s.packages);
  const priceList = useExtras((s) => s.priceList);
  const usdRate = useSettings((s) => s.usdRate);
  const addPlanItems = useClinic((s) => s.addPlanItems);
  const green = TYPE_META.private.hex;

  /** يضيف حزمة للخطة كبنود (انظر packageItems: صافي مجموعها = سعر الحزمة) */
  const addPackageToPlan = (pk: TreatmentPackage) => {
    if (!planId) return;
    const items = packageItems(pk.procedures, pk.procedures.map((name) => priceForProcedure(name, priceList, usdRate)), pk.price, pk.name);
    addPlanItems(patientId, items, planId);
    onClose();
  };

  return (
    <Sheet visible={!!planId} onClose={onClose} title="إضافة حزمة للخطة">
      {packages.length === 0 ? (
        <Text className="text-xs text-muted leading-5">لا حزم بعد. أنشئها من الأسعار ← «حزمة جديدة».</Text>
      ) : (
        packages.map((pk) => (
          <Pressable key={pk.id} onPress={() => addPackageToPlan(pk)} className="flex-row items-center justify-between py-3 border-b border-line">
            <View className="flex-1 pe-2">
              <Text w="semi">{pk.name}</Text>
              <Text className="text-xs text-muted">{pk.procedures.join(" + ")}</Text>
            </View>
            <Text w="bold" style={{ color: green }}>{fmtMoneyP(pk.price, currency)}</Text>
          </Pressable>
        ))
      )}
    </Sheet>
  );
}
