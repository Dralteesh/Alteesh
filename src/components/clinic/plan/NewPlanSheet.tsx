import { useState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useClinic } from "@/store/clinic/useClinic";

export function NewPlanSheet({ visible, patientId, onClose, onCreated }: { visible: boolean; patientId: string; onClose: () => void; onCreated: (planId: string) => void }) {
  const addPlan = useClinic((s) => s.addPlan);
  const [title, setTitle] = useState("");
  useEffect(() => {
    if (visible) setTitle("");
  }, [visible]);

  const create = () => {
    const id = addPlan(patientId, title.trim() || "خطة علاج", []);
    setTitle("");
    onCreated(id);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="خطة جديدة">
      <Field label="عنوان الخطة" value={title} onChangeText={setTitle} placeholder="مثال: تأهيل الفك العلوي" />
      <Button label="إنشاء وإضافة البنود" icon="arrow-forward" type="private" onPress={create} />
    </Sheet>
  );
}
