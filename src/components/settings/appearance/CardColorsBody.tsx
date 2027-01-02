import { useRef, useState, type ReactNode } from "react";
import { Image, Modal, PanResponder, ScrollView, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { Clr } from "@/design/ui";
import { CARD_SLOTS, fromBrand, headColor, hexToHsv, hsvToHex, logoPalette, tileColor, type CardColors, type CardSlot } from "@/lib/theme/cardColors";
import { normalizeHex } from "@/lib/theme/color";
import { useSettings } from "@/store/settings/useSettings";
import { useUiPrefs } from "@/store/settings/useUiPrefs";
import { toast } from "@/store/ui/useToast";
import { LogoPixels } from "./LogoPixels";

const HUES = ["#FF0000", "#FFFF00", "#00FF00", "#00FFFF", "#0000FF", "#FF00FF", "#FF0000"] as const;
const W = 260;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** مساحة تُسحب بالإصبع وتعيد الموضع 0..1 */
function Drag({ height, onPos, children }: { height: number; onPos: (x: number, y: number) => void; children: ReactNode }) {
  const cb = useRef(onPos);
  cb.current = onPos;
  const start = useRef({ x: 0, y: 0 });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        start.current = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
        cb.current(clamp(start.current.x / W), clamp(start.current.y / height));
      },
      onPanResponderMove: (_e, g) => cb.current(clamp((start.current.x + g.dx) / W), clamp((start.current.y + g.dy) / height)),
    }),
  ).current;
  return (
    <View {...pan.panHandlers} style={{ width: W, height, direction: "ltr" }}>
      <View pointerEvents="none" style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

function Picker({ title, initial, onDone, onClose }: { title: string; initial: string; onDone: (hex: string) => void; onClose: () => void }) {
  const [hsv, setHsv] = useState(() => hexToHsv(initial));
  const [text, setText] = useState(initial);
  const [h, s, v] = hsv;
  const set = (next: [number, number, number]) => {
    setHsv(next);
    setText(hsvToHex(...next));
  };
  const hex = hsvToHex(h, s, v);
  const knob = { position: "absolute" as const, width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: "#FFFFFF", elevation: 3 };
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#0008", alignItems: "center", justifyContent: "center" }}>
        <View style={{ backgroundColor: Clr.surface, borderRadius: 24, padding: 16, gap: 12, width: W + 32 }}>
          <Text w="bold">{title}</Text>
          <Drag height={180} onPos={(x, y) => set([h, x, 1 - y])}>
            <LinearGradient colors={["#FFFFFF", hsvToHex(h, 1, 1)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: 12 }}>
              <LinearGradient colors={["#00000000", "#000000"]} style={{ flex: 1, borderRadius: 12 }} />
            </LinearGradient>
            <View style={[knob, { start: s * W - 11, top: (1 - v) * 180 - 11, backgroundColor: hex }]} />
          </Drag>
          <Drag height={32} onPos={(x) => set([x * 359, s, v])}>
            <LinearGradient colors={HUES} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: 16 }} />
            <View style={[knob, { start: (h / 360) * W - 11, top: 5, backgroundColor: hsvToHex(h, 1, 1) }]} />
          </Drag>
          <TextInput
            value={text}
            onChangeText={(t) => {
              setText(t);
              const n = t.replace("#", "").length === 6 ? normalizeHex(t) : null;
              if (n) setHsv(hexToHsv(n));
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={7}
            accessibilityLabel="رمز اللون"
            style={{ borderWidth: 2, borderColor: hex, borderRadius: 12, minHeight: 44, textAlign: "center", color: Clr.ink }}
          />
          <Button label="اختيار" onPress={() => onDone(hex)} />
          <Button label="إلغاء" variant="outline" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

/** «ألوان بطاقات العيادة»: مسودة بمعاينة، ولا يتغيّر التطبيق إلا عند الحفظ */
export function CardColorsBody() {
  const saved = useUiPrefs((s) => s.cardColors);
  const save = useUiPrefs((s) => s.setCardColors);
  const logo = useSettings((s) => s.clinicLogo);
  const [draft, setDraft] = useState<CardColors>(saved);
  const [open, setOpen] = useState<CardSlot | null>(null);
  const [found, setFound] = useState<string[]>([]);
  const color = (id: CardSlot) => draft[id] ?? CARD_SLOTS.find((x) => x.id === id)!.fallback;
  const slot = CARD_SLOTS.find((x) => x.id === open);

  return (
    <>
      <SectionHeader title="ألوان بطاقات العيادة" />
      <Card>
        {logo ? (
          <>
            <LogoPixels uri={logo} onPixels={(px) => setFound(logoPalette(px))} />
            <View className="flex-row items-center flex-wrap gap-2 mb-2">
              <Image source={{ uri: logo }} style={{ width: 48, height: 48, borderRadius: 10 }} />
              {found.map((c) => (
                <Pressable key={c} onPress={() => setDraft(fromBrand(c))} accessibilityLabel={`ألوان متناسقة من ${c}`} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c, borderWidth: 1, borderColor: Clr.line }} />
              ))}
            </View>
            <Text className="text-sm text-muted mb-2">اضغط لونًا من شعارك لتتلوّن كل البطاقات بتناسق معه.</Text>
          </>
        ) : (
          <Text className="text-sm text-muted mb-2">أضف شعار العيادة من «الأنواع والشعارات» لتظهر ألوانه هنا.</Text>
        )}
        {CARD_SLOTS.map((x) => (
          <Pressable key={x.id} onPress={() => setOpen(x.id)} accessibilityLabel={`تغيير لون ${x.label}`} className="flex-row items-center gap-3 py-2" style={{ minHeight: 52 }}>
            <Text w="semi" className="flex-1">{x.label}</Text>
            <View style={{ width: 66, height: 30, borderRadius: 10, borderWidth: 1, borderColor: Clr.line, backgroundColor: color(x.id) }} />
          </Pressable>
        ))}

        <Text className="text-sm text-muted my-2">معاينة</Text>
        <View style={{ backgroundColor: headColor(color("brand")), borderRadius: 16, padding: 12 }}>
          <Text w="bold" style={{ color: "#FFFFFF" }}>اليوم في العيادة</Text>
        </View>
        <ScrollView horizontal contentContainerStyle={{ gap: 6, paddingVertical: 8 }}>
          {(["light", "beige", "blue"] as const).map((id) => (
            <View key={id} style={{ backgroundColor: tileColor(color(id), false), borderRadius: 16, padding: 14 }}>
              <Text w="semi" style={{ color: "#0A3A5A" }}>بطاقة</Text>
            </View>
          ))}
        </ScrollView>

        <Button label="حفظ الألوان" onPress={() => { save(draft); toast("حُفظت ألوان البطاقات.", "success"); }} />
        <View className="mt-2">
          <Button label="العودة للألوان الأصلية" variant="outline" onPress={() => { setDraft({}); save({}); }} />
        </View>
      </Card>
      {slot ? (
        <Picker title={slot.label} initial={color(slot.id)} onClose={() => setOpen(null)} onDone={(hex) => { setDraft({ ...draft, [slot.id]: hex }); setOpen(null); }} />
      ) : null}
    </>
  );
}
