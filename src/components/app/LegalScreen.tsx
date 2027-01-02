import { Linking } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { LEGAL_UPDATED, type LegalSection } from "@/lib/account/legal";

export function LegalScreen({ title, sections, publicUrl }: { title: string; sections: LegalSection[]; publicUrl?: string }) {
  return (
    <Screen title={title} subtitle={`آخر تحديث: ${LEGAL_UPDATED}`} back>
      {sections.map((s) => (
        <Card key={s.title} className="mb-3">
          <Text w="semi">{s.title}</Text>
          <Text className="text-muted text-sm mt-1 leading-6">{s.body}</Text>
        </Card>
      ))}
      {publicUrl ? <Button label="الصفحة العامة (للمتجر والمشاركة)" icon="link" variant="soft" onPress={() => void Linking.openURL(publicUrl)} /> : null}
    </Screen>
  );
}
