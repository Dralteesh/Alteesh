import { ClrLight as Clr } from "@/design/ui";
import { View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { Text } from "@/components/ui/Text";
import { DS } from "@/design/tokens";
import { arc, polar } from "@/components/weather/weatherUtils";

/** عدّاد الحرارة الدائري: قوس يبيّن موضع الحرارة الحالية بين صغرى اليوم وعظماه */
export function TempDial({ temp, cur, lo, hi, label, sub, size = 250 }: { temp: string; cur: number; lo: number; hi: number; label: string; sub: string; size?: number }) {
  const C = size / 2;
  const R = C - 22;
  const START = 225;
  const END = 495;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center", alignSelf: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        {Array.from({ length: 48 }, (_, i) => {
          const deg = i * 7.5;
          const a = polar(C, C, C - 4, deg);
          const b = polar(C, C, C - (i % 4 === 0 ? 14 : 9), deg);
          return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={Clr.white} strokeOpacity={i % 4 === 0 ? 0.55 : 0.25} strokeWidth={2} strokeLinecap="round" />;
        })}
        <Path d={arc(C, C, R - 10, START, END)} stroke={Clr.white} strokeOpacity={0.18} strokeWidth={12} strokeLinecap="round" fill="none" />
      </Svg>
      <DialArc size={size} C={C} R={R - 10} START={START} END={END} cur={cur} lo={lo} hi={hi} />
      <View style={{ width: size * 0.56, height: size * 0.56, borderRadius: size * 0.28, backgroundColor: Clr.surface, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10 }}>
        <Text style={{ fontSize: 12, color: Clr.mute2 }}>{label}</Text>
        <Text w="bold" style={{ fontSize: 44, lineHeight: 54, color: DS.night, fontVariant: ["tabular-nums"] }}>
          {temp}
        </Text>
        <Text style={{ fontSize: 11, color: Clr.mute2 }}>{sub}</Text>
      </View>
    </View>
  );
}

/** قوس التقدّم (منفصل ليبقى TempDial بسيطًا) */
function DialArc({ size, C, R, START, END, cur, lo, hi }: { size: number; C: number; R: number; START: number; END: number; cur: number; lo: number; hi: number }) {
  const frac = hi > lo ? Math.min(Math.max((cur - lo) / (hi - lo), 0), 1) : 0.5;
  const ang = START + (END - START) * frac;
  const k = polar(C, C, R, ang);
  return (
    <Svg width={size} height={size} style={{ position: "absolute" }}>
      <Path d={arc(C, C, R, START, Math.max(ang, START + 1))} stroke="#FBC8A0" strokeWidth={12} strokeLinecap="round" fill="none" />
      <Circle cx={k.x} cy={k.y} r={9} fill={Clr.white} />
      <Circle cx={k.x} cy={k.y} r={4} fill={DS.accent} />
    </Svg>
  );
}
