import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { disableQuick, quickState } from "@/lib/security/quickLogin";
import { toast } from "@/store/ui/useToast";

/** يظهر فقط حين يكون الدخول بالبصمة مفعّلًا: إتاحة إيقافه وحذف كلمة المرور المحفوظة */
export function QuickLoginRow() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    void quickState().then((q) => alive && setOn(q.enabled));
    return () => {
      alive = false;
    };
  }, []);
  if (!on) return null;
  return (
    <View>
      <SectionHeader title="الدخول بالبصمة" />
      <Card>
        <Text className="text-sm text-muted mb-3">مفعّل: كلمة المرور محفوظة مشفّرة في مخزن الأمان بالهاتف ولا تُفتح إلا ببصمتك.</Text>
        <Button
          label="إيقاف الدخول بالبصمة وحذف المحفوظ"
          icon="finger-print"
          variant="soft"
          onPress={async () => {
            await disableQuick();
            setOn(false);
            toast("أُوقف الدخول بالبصمة", "success");
          }}
        />
      </Card>
    </View>
  );
}
