import { memo } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { CHARACTER_PARTS, type CharacterPartName } from "./CharacterArt";

/**
 * الشخصية الرئيسية (من assets/character-svg عبر CharacterArt.ts — لا حاجة لرفع الـSVG ثانية).
 * - <Character />            الجسم كاملًا (fullBody).
 * - <CharacterPart name />   جزء واحد (head, torso, armUpperL, handR, shoeL, ...). crop=false يرسمه على اللوحة الكاملة
 *                            فتتراكب الأجزاء فوق بعضها بمواضعها الأصلية (للتركيب والتحريك).
 * - partBox(name)            إطار الجزء بإحداثيات اللوحة، لوضعه مطلقًا عند التحريك (كما في Skull.tsx).
 * أفكار التوسّع (أسنان العيادة، الأرجل، الصلاة): انظر docs/archive/CHARACTER-AR.md.
 */
export const CHAR_CANVAS = { w: 51500, h: 72800 } as const;

export const partBox = (name: CharacterPartName) => CHARACTER_PARTS[name].box;

type PartProps = {
  name: CharacterPartName;
  /** العرض بالبكسل؛ الارتفاع يُحسب بالنسبة. */
  width: number;
  /** true: قصّ على حدود الجزء. false: اللوحة الكاملة (للتراكب). */
  crop?: boolean;
  style?: StyleProp<ViewStyle>;
};

export const CharacterPart = memo(function CharacterPart({ name, width, crop = true, style }: PartProps) {
  const p = CHARACTER_PARTS[name];
  const [x0, y0, x1, y1] = crop ? p.box : [0, 0, p.vb[0], p.vb[1]];
  const w = x1 - x0;
  const h = y1 - y0;
  return (
    <Svg pointerEvents="none" style={style} width={width} height={(width * h) / w} viewBox={`${x0} ${y0} ${w} ${h}`}>
      {p.shapes.map(([fill, d], i) => (
        <Path key={i} d={d} fill={fill} fillRule="evenodd" />
      ))}
    </Svg>
  );
});

export const Character = memo(function Character({ width, style }: { width: number; style?: StyleProp<ViewStyle> }) {
  return <CharacterPart name="fullBody" width={width} style={style} />;
});
