import { memo } from "react";
import Svg, { Ellipse, G, Line, Path } from "react-native-svg";
import { CHARACTER_PARTS, type CharacterPartName } from "./CharacterArt";

/**
 * الشخصية بحسب الطقس: مظلة (مطر) أو وشاح (برد) على لوحتها الأصلية 51500×72800 بإطار موسَّع للأعلى.
 * - الوشاح: فوق `fullBody` (الرقبة x 22706–27347، y 26811–29039).
 * - المظلة: تُرفع الذراع L (كتف −115، كوع −51: وضعية التلويح) فتصير اليد عند ≈ (38970, 12820) وتقبض على العمود؛
 *   القبّة مائلة 24° فوق الرأس. الذراع تُرسم بأجزائها لا من `fullBody`. الأشكال بإحداثيات اللوحة؛ اضبطها بصريًا إن لزم.
 */
export type WeatherGear = "umbrella" | "scarf" | "none";

const VB = { x: 5000, y: -14500, w: 54000, h: 84000 };
/** الجسم دون الذراعين (للمظلة: الذراع L مرفوعة والـR تبقى نازلة) */
const BASE: CharacterPartName[] = ["shoeL", "shoeR", "legLowerL", "legLowerR", "legUpperL", "legUpperR", "pelvis", "spine", "torso", "neck", "head"];
const shapesOf = (n: CharacterPartName) => CHARACTER_PARTS[n].shapes.map(([fill, d], i) => <Path key={n + i} d={d} fill={fill} fillRule="evenodd" />);

const RED = "#E11D48";
const RED_DARK = "#BE123C";
const BLUE = "#2F6FDE";
const BLUE_DARK = "#1E4DB7";

export const CharacterWeather = memo(function CharacterWeather({ width, gear }: { width: number; gear: WeatherGear }) {
  const s = width / VB.w;
  const body = CHARACTER_PARTS.fullBody;
  return (
    <Svg pointerEvents="none" width={width} height={VB.h * s} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}>
      {gear === "umbrella"
        ? [...BASE, "armUpperR", "armLowerR", "handR"].map((n) => <G key={n}>{shapesOf(n as CharacterPartName)}</G>)
        : body.shapes.map(([fill, d], i) => <Path key={i} d={d} fillRule="evenodd" fill={fill} />)}
      {gear === "scarf" ? (
        <>
          <Path d="M26700 29000Q28000 33500 27200 37200L24700 36600Q25500 33000 24900 29200Z" fill={RED} />
          <Path d="M25300 34200L27500 34700M25400 35600L27300 36000" stroke={RED_DARK} strokeWidth={500} strokeLinecap="round" />
          <Ellipse cx={25030} cy={28300} rx={3900} ry={1500} fill={RED} />
          <Path d="M21600 28000Q25030 29700 28460 28000" stroke={RED_DARK} strokeWidth={500} fill="none" strokeLinecap="round" />
        </>
      ) : null}
      {gear === "umbrella" ? (
        <>
          {/* العمود والقبّة (خلف اليد ليظهر القبض) */}
          <G transform="rotate(-24 32000 -1000)">
            <Line x1={32000} y1={-1000} x2={32000} y2={16000} stroke="#374151" strokeWidth={700} strokeLinecap="round" />
            <Path d="M14000 -1000Q32000 -24000 50000 -1000Q44000 -4200 38000 -1000Q32000 -4200 26000 -1000Q20000 -4200 14000 -1000Z" fill={BLUE} />
            <Path d="M32000 -1000Q24000 -9000 26000 -1000ZM32000 -1000Q40000 -9000 38000 -1000Z" fill={BLUE_DARK} />
            <Line x1={32000} y1={-12200} x2={32000} y2={-13500} stroke="#374151" strokeWidth={600} strokeLinecap="round" />
          </G>
          <Ellipse cx={9000} cy={14000} rx={450} ry={950} fill="#8ACEE5" />
          <Ellipse cx={12500} cy={26000} rx={450} ry={950} fill="#8ACEE5" />
          <Ellipse cx={7500} cy={38000} rx={450} ry={950} fill="#8ACEE5" />
          <Ellipse cx={14500} cy={50000} rx={450} ry={950} fill="#8ACEE5" />
          {/* الذراع L مرفوعة تمسك العمود */}
          <G transform="rotate(-115 32500 29500)">
            {shapesOf("armUpperL")}
            <G transform="rotate(-51 35500 37000)">
              {shapesOf("armLowerL")}
              {shapesOf("handL")}
            </G>
          </G>
        </>
      ) : null}
    </Svg>
  );
});
