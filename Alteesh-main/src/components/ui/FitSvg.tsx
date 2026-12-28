import { useState, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

/**
 * يقيس حاويته ويمرّر العرض والارتفاع بالأرقام لرسم SVG.
 * السبب: react-native-svg على أندرويد قد يُبقي حجمه القديم بعد تدوير الشاشة أو تغيّر القياس
 * عند استعمال width="100%"، فيظهر الرسم مقصوصًا (نص أبيض على أرضية فاتحة). الأرقام + key تُجبر إعادة الرسم.
 */
export function FitSvg({ style, children }: { style?: StyleProp<ViewStyle>; children: (w: number, h: number) => ReactNode }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  return (
    <View
      pointerEvents="none"
      style={style ?? StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setBox((b) => (Math.abs(b.w - width) < 0.5 && Math.abs(b.h - height) < 0.5 ? b : { w: width, h: height }));
      }}
    >
      {box.w > 0 && box.h > 0 ? children(Math.round(box.w), Math.round(box.h)) : null}
    </View>
  );
}
