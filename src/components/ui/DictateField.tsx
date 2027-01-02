import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useRef, useState, type ComponentProps } from "react";
import { Alert, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Field } from "@/components/ui/Field";
import { appendText, dictationAvailable, startDictation, stopDictation, useDictationEvent } from "@/lib/platform/dictation";

type FieldProps = ComponentProps<typeof Field>;

/** منطق الإملاء الصوتي المشترك: يضيف المنطوق إلى نهاية النص الحالي (ar-SA) */
export function useDictate(value: string, onChangeText: (v: string) => void) {
  const [on, setOn] = useState(false);
  const base = useRef("");

  useDictationEvent("result", (e: any) => {
    if (!on) return;
    const t: string = e?.results?.[0]?.transcript ?? "";
    const full = appendText(base.current, t);
    onChangeText(full);
    if (e?.isFinal) base.current = full;
  });
  useDictationEvent("end", () => setOn(false));
  useDictationEvent("error", (e: any) => {
    if (!on) return;
    setOn(false);
    if (e?.error && e.error !== "aborted" && e.error !== "no-speech") Alert.alert("تعذّر الإملاء", e?.message ?? String(e.error));
  });

  const toggle = async () => {
    if (on) {
      stopDictation();
      setOn(false);
      return;
    }
    base.current = value ?? "";
    const err = await startDictation("ar-SA");
    if (err) Alert.alert("الإملاء الصوتي", err);
    else setOn(true);
  };

  return { on, toggle, available: dictationAvailable };
}

/** زر الميكروفون (يُوضَع بموضع مطلق أعلى الحقل؛ لا يظهر بلا الحزمة) */
export function MicButton({ on, onPress, top = -2, big }: { on: boolean; onPress: () => void; top?: number; /** زر كبير (44px) للاستعمال بالقفازات في وضع الكرسي */ big?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ position: "absolute", top: big ? top - 6 : top, end: 0 }} accessibilityLabel={on ? "إيقاف الإملاء الصوتي" : "إملاء صوتي"}>
      <View style={{ backgroundColor: on ? Clr.bad : Clr.line3, ...(big ? { minHeight: 44, minWidth: 56, justifyContent: "center" } : null) }} className="flex-row items-center gap-1.5 rounded-full px-3 py-1">
        <Ionicons name={on ? "stop-circle" : "mic"} size={big ? 24 : 16} color={on ? Clr.white : Clr.text2} />
      </View>
    </Pressable>
  );
}

/**
 * حقل نصي مع زر ميكروفون للإملاء الصوتي بالعربية (ar-SA).
 * بدون الحزمة يظهر كحقل عادي تمامًا.
 */
export function DictateField({ value, onChangeText, bigMic, ...rest }: FieldProps & { value: string; onChangeText: (v: string) => void; bigMic?: boolean }) {
  const d = useDictate(value, onChangeText);
  return (
    <View>
      <Field {...rest} value={value} onChangeText={onChangeText} />
      {d.available ? <MicButton on={d.on} onPress={d.toggle} big={bigMic} /> : null}
    </View>
  );
}
