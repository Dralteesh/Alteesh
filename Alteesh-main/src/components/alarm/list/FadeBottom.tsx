import { FitSvg } from "@/components/ui/FitSvg";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { screenBg } from "@/lib/ui";
import { s } from "./styles";

export function FadeBottom({ land }: { land: boolean }) {
  return (
    <View pointerEvents="none" style={[s.fade, land ? { height: 90 } : null]}>
      <FitSvg>
        {(w, h) => (
          <Svg key={`${w}x${h}`} width={w} height={h}>
            <Defs>
              <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={screenBg()} stopOpacity={0} />
                <Stop offset="1" stopColor={screenBg()} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width={w} height={h} fill="url(#fade)" />
          </Svg>
        )}
      </FitSvg>
    </View>
  );
}
