import { ClrLight as Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useState } from "react";
import { ActivityIndicator, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { inputAlign } from "@/lib/platform/rtl";
import { searchCities, type City } from "@/lib/forecast/weather";

/** نافذة المدن: بحث وإضافة، واختيار/حذف المدن المحفوظة */
export function CitiesSheet({
  visible,
  onClose,
  cities,
  index,
  onPick,
  onAdd,
  onRemove,
}: {
  visible: boolean;
  onClose: () => void;
  cities: City[];
  index: number;
  onPick: (i: number) => void;
  onAdd: (c: City) => void;
  onRemove: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<City[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (q.trim().length < 2) {
      setRes([]);
      setErr(null);
      return;
    }
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        setRes(await searchCities(q));
        setErr(null);
      } catch {
        setErr("تعذّر البحث. تحقق من الإنترنت.");
      } finally {
        setBusy(false);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <Sheet visible={visible} onClose={onClose} title="المدن">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 2, borderColor: Clr.line, borderRadius: 16, paddingHorizontal: 12, marginBottom: 12 }}>
        <Ionicons name="search" size={18} color={Clr.faint} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="ابحث عن مدينة…"
          placeholderTextColor={Clr.faint}
          style={{ flex: 1, paddingVertical: 10, fontFamily: "Cairo_600SemiBold", fontSize: 15, textAlign: inputAlign(), color: Clr.ink }}
        />
        {busy ? <ActivityIndicator size="small" /> : null}
      </View>
      {err ? <Text className="text-xs text-muted mb-2">{err}</Text> : null}
      {res.map((c) => (
        <Pressable key={c.id} onPress={() => { setQ(""); onAdd(c); }} className="flex-row items-center gap-3 py-3 border-b border-line">
          <Ionicons name="add-circle-outline" size={22} color={Clr.accent} />
          <View className="flex-1">
            <Text w="semi">{c.name}</Text>
            {c.sub ? <Text className="text-xs text-muted">{c.sub}</Text> : null}
          </View>
        </Pressable>
      ))}
      {res.length === 0 ? (
        <>
          <Text w="bold" className="text-sm mb-1 mt-1">
            مدنك المحفوظة
          </Text>
          {cities.map((c, i) => (
            <View key={c.id} className="flex-row items-center gap-3 py-3 border-b border-line">
              <Pressable onPress={() => onPick(i)} className="flex-1 flex-row items-center gap-3">
                <Ionicons name={i === index ? "radio-button-on" : "radio-button-off"} size={20} color={Clr.accent} />
                <Text w={i === index ? "bold" : "semi"}>{c.name}</Text>
              </Pressable>
              {cities.length > 1 ? (
                <Pressable onPress={() => onRemove(c.id)} hitSlop={10} accessibilityLabel="حذف المدينة">
                  <Ionicons name="trash-outline" size={20} color="#B91C1C" />
                </Pressable>
              ) : null}
            </View>
          ))}
        </>
      ) : null}
    </Sheet>
  );
}
