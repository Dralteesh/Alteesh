import { useEffect, useState } from "react";
import { Modal, View } from "react-native";
import { Image } from "expo-image";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import type { PhotoCropRect } from "@/lib/patients/photoModel";

const MIN = 48; // أصغر ضلع للمستطيل (بكسلات الشاشة)
const HANDLE = 44;

const clamp = (v: number, lo: number, hi: number) => {
  "worklet";
  return Math.min(hi, Math.max(lo, v));
};

type Corner = "tl" | "tr" | "bl" | "br";
type Props = { visible: boolean; uri: string | null; width: number; height: number; onCancel: () => void; onDone: (r: PhotoCropRect) => void };

/**
 * قصّ حر: مستطيل يُسحب من جسمه (تحريك) ومن زواياه الأربع (تغيير الحجم) فوق الصورة.
 * يُرجع نِسَبًا (0..1) من الصورة المعروضة، وتحويلها لبكسلات في `rectFromFrac`.
 */
export function PhotoCropper({ visible, uri, width: iw, height: ih, onCancel, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const scale = box.w > 0 && iw > 0 && ih > 0 ? Math.min(box.w / iw, box.h / ih) : 0;
  const dw = iw * scale;
  const dh = ih * scale;
  const ox = (box.w - dw) / 2;
  const oy = (box.h - dh) / 2;

  const rx = useSharedValue(0);
  const ry = useSharedValue(0);
  const rw = useSharedValue(0);
  const rh = useSharedValue(0);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  const sw = useSharedValue(0);
  const sh = useSharedValue(0);

  // مستطيل ابتدائي: الصورة كلها بهامش 10%
  useEffect(() => {
    if (!visible || !scale) return;
    rx.value = ox + dw * 0.1;
    ry.value = oy + dh * 0.1;
    rw.value = dw * 0.8;
    rh.value = dh * 0.8;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, uri, scale, box.w, box.h]);

  const begin = () => {
    "worklet";
    sx.value = rx.value;
    sy.value = ry.value;
    sw.value = rw.value;
    sh.value = rh.value;
  };

  const body = Gesture.Pan()
    .onBegin(begin)
    .onUpdate((e) => {
      rx.value = clamp(sx.value + e.translationX, ox, ox + dw - sw.value);
      ry.value = clamp(sy.value + e.translationY, oy, oy + dh - sh.value);
    });

  const corner = (c: Corner) =>
    Gesture.Pan()
      .onBegin(begin)
      .onUpdate((e) => {
        const left = c === "tl" || c === "bl";
        const top = c === "tl" || c === "tr";
        if (left) {
          const nx = clamp(sx.value + e.translationX, ox, sx.value + sw.value - MIN);
          rx.value = nx;
          rw.value = sx.value + sw.value - nx;
        } else {
          rw.value = clamp(sw.value + e.translationX, MIN, ox + dw - sx.value);
        }
        if (top) {
          const ny = clamp(sy.value + e.translationY, oy, sy.value + sh.value - MIN);
          ry.value = ny;
          rh.value = sy.value + sh.value - ny;
        } else {
          rh.value = clamp(sh.value + e.translationY, MIN, oy + dh - sy.value);
        }
      });

  const gTL = corner("tl");
  const gTR = corner("tr");
  const gBL = corner("bl");
  const gBR = corner("br");

  const frame = useAnimatedStyle(() => ({ left: rx.value, top: ry.value, width: rw.value, height: rh.value }));
  const dimTop = useAnimatedStyle(() => ({ left: 0, top: 0, width: box.w, height: ry.value }));
  const dimBottom = useAnimatedStyle(() => ({ left: 0, top: ry.value + rh.value, width: box.w, height: Math.max(0, box.h - ry.value - rh.value) }));
  const dimLeft = useAnimatedStyle(() => ({ left: 0, top: ry.value, width: rx.value, height: rh.value }));
  const dimRight = useAnimatedStyle(() => ({ left: rx.value + rw.value, top: ry.value, width: Math.max(0, box.w - rx.value - rw.value), height: rh.value }));
  const hTL = useAnimatedStyle(() => ({ left: rx.value - HANDLE / 2, top: ry.value - HANDLE / 2 }));
  const hTR = useAnimatedStyle(() => ({ left: rx.value + rw.value - HANDLE / 2, top: ry.value - HANDLE / 2 }));
  const hBL = useAnimatedStyle(() => ({ left: rx.value - HANDLE / 2, top: ry.value + rh.value - HANDLE / 2 }));
  const hBR = useAnimatedStyle(() => ({ left: rx.value + rw.value - HANDLE / 2, top: ry.value + rh.value - HANDLE / 2 }));

  const done = () => {
    if (!dw || !dh) return onCancel();
    onDone({ x: (rx.value - ox) / dw, y: (ry.value - oy) / dh, w: rw.value / dw, h: rh.value / dh });
  };

  const dim = { position: "absolute", backgroundColor: "rgba(0,0,0,0.55)" } as const;
  const handle = (g: ReturnType<typeof corner>, st: ReturnType<typeof useAnimatedStyle>, key: string) => (
    <GestureDetector key={key} gesture={g}>
      <Animated.View style={[{ position: "absolute", width: HANDLE, height: HANDLE, alignItems: "center", justifyContent: "center" }, st]}>
        <View style={{ width: 20, height: 20, borderRadius: 4, backgroundColor: "#fff", borderWidth: 2, borderColor: "#0ea5e9" }} />
      </Animated.View>
    </GestureDetector>
  );

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#000" }}>
        <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 8 }}>
          <Text w="semi" style={{ color: "#fff" }}>اسحب المستطيل أو زواياه لتحديد المنطقة</Text>
        </View>
        <View style={{ flex: 1 }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
          {uri && scale ? (
            <>
              <Image source={{ uri }} style={{ position: "absolute", left: ox, top: oy, width: dw, height: dh }} contentFit="fill" />
              <Animated.View pointerEvents="none" style={[dim, dimTop]} />
              <Animated.View pointerEvents="none" style={[dim, dimBottom]} />
              <Animated.View pointerEvents="none" style={[dim, dimLeft]} />
              <Animated.View pointerEvents="none" style={[dim, dimRight]} />
              <GestureDetector gesture={body}>
                <Animated.View style={[{ position: "absolute", borderWidth: 2, borderColor: "#fff" }, frame]} />
              </GestureDetector>
              {handle(gTL, hTL, "tl")}
              {handle(gTR, hTR, "tr")}
              {handle(gBL, hBL, "bl")}
              {handle(gBR, hBR, "br")}
            </>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: insets.bottom + 12 }}>
          <View style={{ flex: 1 }}><Button label="تم" icon="checkmark" onPress={done} /></View>
          <View style={{ flex: 1 }}><Button label="إلغاء" variant="soft" onPress={onCancel} /></View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
