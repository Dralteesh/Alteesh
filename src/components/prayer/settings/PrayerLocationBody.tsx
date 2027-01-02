import { toast } from "@/store/ui/useToast";
import { Clr } from "@/design/ui";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { FieldRow } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { setCity } from "@/lib/islamic/prayer";
import { useSettings } from "@/store/settings/useSettings";

/** قسم «الموقع»: واجهة الصلاة وتحديد الموقع (للمواقيت والقبلة) */
export function PrayerLocationBody() {
  const s = useSettings();

  const locate = async () => {
    try {
      const Location = await import("expo-location");
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        toast("فعّل إذن الموقع للتطبيق من إعدادات الهاتف.", "warn");
        return;
      }
      const pos =
        (await Location.getLastKnownPositionAsync()) ??
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      const { latitude: lat, longitude: lng } = pos.coords;
      let name = "موقعي";
      try {
        const g = (await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }))[0];
        name = g?.city || g?.subregion || g?.region || name;
      } catch {}
      s.update({ location: { name, lat, lng } });
      setCity({ name, lat, lng });
      toast(`الموقع: ${name}`, "success");
    } catch {
      toast("شغّل GPS وجرّب مجددًا.", "warn");
    }
  };

  return (
    <Card>
        <FieldRow label="واجهة الصلاة">
          <View className="flex-row gap-2">
            <Chip label="الكلاسيكية" selected={s.prayerUi !== "scenic"} color={Clr.good} onPress={() => s.update({ prayerUi: "classic" })} />
            <Chip label="الجبلية" selected={s.prayerUi === "scenic"} color={Clr.good} onPress={() => s.update({ prayerUi: "scenic" })} />
          </View>
        </FieldRow>
        <FieldRow label="الموقع (للمواقيت والقبلة)">
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button label="تحديد موقعي" icon="locate" variant="soft" onPress={locate} />
            </View>
            <View className="flex-1">
              <Button label="حماه (الافتراضي)" icon="refresh" variant="soft" onPress={() => { s.update({ location: null }); setCity(null); }} />
            </View>
          </View>
          <Text className="text-xs text-muted mt-1">
            يُحفظ الموقع على الجهاز، وتعمل المواقيت والقبلة بعدها بلا إنترنت.
          </Text>
        </FieldRow>
    </Card>
  );
}
