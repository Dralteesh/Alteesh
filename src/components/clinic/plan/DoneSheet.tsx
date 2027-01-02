import { useState, useEffect } from "react";
import { DateField } from "@/components/ui/pickers";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { toISO } from "@/lib/common/dates";
import { useClinic } from "@/store/clinic/useClinic";

export function DoneSheet({ target, onClose }: { target: { planId: string; itemId: string } | null; onClose: () => void }) {
  const completePlanItem = useClinic((s) => s.completePlanItem);
  const [doneDate, setDoneDate] = useState(toISO(new Date()));
  useEffect(() => {
    if (target) setDoneDate(toISO(new Date()));
  }, [target]);

  return (
    <Sheet visible={!!target} onClose={onClose} title="إنجاز البند">
      <Text className="text-sm text-muted mb-3">
        سيُضاف هذا البند كجلسة في حساب المريض بتكلفته، ويُحتسب في المستحق.
      </Text>
      <DateField label="تاريخ الجلسة" value={doneDate} onChange={(v) => v && setDoneDate(v)} />
      <Button
        label="تأكيد الإنجاز"
        icon="checkmark-done"
        type="private"
        onPress={() => {
          if (target) completePlanItem(target.planId, target.itemId, doneDate);
          onClose();
        }}
      />
    </Sheet>
  );
}
