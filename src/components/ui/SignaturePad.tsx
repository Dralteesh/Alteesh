import { ClrLight as Clr } from "@/design/ui";
import { useRef, useState } from "react";
import { type GestureResponderEvent, Modal, PanResponder, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import type { Signature } from "@/lib/documents/signature";

const H = 220;

type Props = {
  visible: boolean;
  title?: string;
  onSave: (sig: Signature) => void;
  onCancel: () => void;
};

/** لوحة توقيع: ارسم بالإصبع ثم «اعتماد». تُخزَّن المسارات فقط. */
export function SignaturePad({ visible, title = "التوقيع", onSave, onCancel }: Props) {
  const [paths, setPaths] = useState<string[]>([]);
  const [live, setLive] = useState("");
  const [width, setWidth] = useState(300);
  const pathsRef = useRef<string[]>([]);
  const liveRef = useRef("");

  const pt = (e: GestureResponderEvent) => `${e.nativeEvent.locationX.toFixed(1)},${e.nativeEvent.locationY.toFixed(1)}`;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        liveRef.current = `M${pt(e)} L${pt(e)}`;
        setLive(liveRef.current);
      },
      onPanResponderMove: (e) => {
        liveRef.current += ` L${pt(e)}`;
        setLive(liveRef.current);
      },
      onPanResponderRelease: () => {
        if (liveRef.current) {
          pathsRef.current = [...pathsRef.current, liveRef.current];
          setPaths(pathsRef.current);
        }
        liveRef.current = "";
        setLive("");
      },
    }),
  ).current;

  const clear = () => {
    pathsRef.current = [];
    liveRef.current = "";
    setPaths([]);
    setLive("");
  };
  const close = () => {
    clear();
    onCancel();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 }}>
          <Text w="bold" className="text-lg mb-1">
            {title}
          </Text>
          <Text className="text-xs text-muted mb-3">ارسم التوقيع داخل المربع</Text>
          <View
            {...pan.panHandlers}
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            style={{ height: H, borderRadius: 16, borderWidth: 1.5, borderColor: Clr.line2, backgroundColor: "#F8FAFC", overflow: "hidden" }}
          >
            <Svg width="100%" height={H} pointerEvents="none">
              {[...paths, live].filter(Boolean).map((d, i) => (
                <Path key={i} d={d} fill="none" stroke="#111" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
              ))}
            </Svg>
          </View>
          <View className="h-3" />
          <Button
            label="اعتماد التوقيع"
            icon="checkmark"
            type="private"
            onPress={() => {
              if (!pathsRef.current.length) return;
              const out = { w: width, h: H, paths: pathsRef.current };
              clear();
              onSave(out);
            }}
          />
          <View className="h-2" />
          <View className="flex-row gap-2">
            <View style={{ flex: 1 }}>
              <Button label="مسح" icon="refresh" variant="soft" type="private" onPress={clear} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="إلغاء" variant="soft" type="private" onPress={close} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
