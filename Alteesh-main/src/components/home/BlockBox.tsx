import { createContext, useContext, useState, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

const WidthCtx = createContext(0);

/** عرض الكتلة الفعلي (dp) داخل شبكة الرئيسية؛ 0 قبل القياس الأول */
export const useBlockWidth = () => useContext(WidthCtx);

/** العرض الذي يضيق عنده المحتوى: البطاقات تنتقل إلى الشكل المدمج (عمودي، نصوص مقصوصة بنقاط) */
export const COMPACT_W = 260;
export const useCompact = () => {
  const w = useContext(WidthCtx);
  return w > 0 && w < COMPACT_W;
};

/** حاوية كتلة الرئيسية: تقيس عرضها وتمرّره للبطاقة لتتكيّف معه */
export function BlockBox({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [w, setW] = useState(0);
  return (
    <View
      style={style}
      onLayout={(e) => {
        const x = Math.round(e.nativeEvent.layout.width);
        setW((p) => (p === x ? p : x));
      }}
    >
      <WidthCtx.Provider value={w}>{children}</WidthCtx.Provider>
    </View>
  );
}
