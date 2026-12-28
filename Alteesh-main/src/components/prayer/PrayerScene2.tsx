import { Clr } from "@/design/ui";
import { memo, useId, type ReactNode } from "react";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Mask,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { PRAYER_THEMES_2, type PrayerTheme2 } from "@/constants/prayerThemes2";
import { FitSvg } from "@/components/ui/FitSvg";
import type { PrayerKey } from "@/types";

const cleanId = (s: string) => s.replace(/[^a-zA-Z0-9]/g, "");

/** تدرّج السماء يملأ الحاوية */
export function SkyGradient({ colors }: { colors: [string, string, string] }) {
  const id = cleanId(useId());
  return (
    <FitSvg>
      {(w, h) => (
        <Svg key={`${w}x${h}`} width={w} height={h}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors[0]} />
              <Stop offset="0.55" stopColor={colors[1]} />
              <Stop offset="1" stopColor={colors[2]} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h} fill={`url(#${id})`} />
        </Svg>
      )}
    </FitSvg>
  );
}

// ======================================================================
// رسم المشهد: مساحة 360×300 تُحاذى إلى الأسفل. الطبقات الثلاث (توهّج / قرص / أفق)
// تتشارك نفس الصندوق والمقياس، فتتراكب بالتطابق وتتوسّطها غيوم الطقس.
// ======================================================================

const VIEW_W = 360;
const VIEW_H = 300;

/** صنوبرة من ثلاث طبقات مثلثية: القاعدة (x, y) والارتفاع h */
function pinePath(x: number, y: number, h: number): string {
  const w = h * 0.34;
  const tier = (ay: number, hw: number, by: number) =>
    `M${x} ${(y - ay).toFixed(1)}L${(x + hw).toFixed(1)} ${(y - by).toFixed(1)}L${(x - hw).toFixed(1)} ${(y - by).toFixed(1)}Z`;
  return (
    tier(h, w * 0.62, h * 0.55) + tier(h * 0.8, w * 0.85, h * 0.28) + tier(h * 0.52, w, 0)
  );
}

// [x, القاعدة, الارتفاع]
const PINES_LEFT: [number, number, number][] = [
  [14, 268, 70],
  [34, 270, 56],
  [54, 264, 86],
  [76, 266, 52],
  [98, 272, 38],
];
const PINES_RIGHT: [number, number, number][] = [
  [268, 260, 42],
  [290, 254, 70],
  [312, 258, 54],
  [334, 252, 88],
  [352, 256, 60],
];
const PINES_MID: [number, number, number][] = [
  [128, 256, 28],
  [146, 254, 22],
  [232, 254, 24],
];
const pines = (list: [number, number, number][]) => list.map(([x, y, h]) => pinePath(x, y, h)).join("");

/** هلال: دائرة بيضاء مقصوصة بدائرة أخرى عبر قناع */
function Moon({ id, t, cy }: { id: string; t: PrayerTheme2; cy: number }) {
  const cx = t.discX;
  const r = t.discR;
  return (
    <>
      <Defs>
        <Mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width={VIEW_W} height={VIEW_H}>
          <Rect width={VIEW_W} height={VIEW_H} fill="#000000" />
          <Circle cx={cx} cy={cy} r={r} fill={Clr.white} />
          <Circle cx={cx + r * 0.5} cy={cy - r * 0.22} r={r * 0.86} fill="#000000" />
        </Mask>
      </Defs>
      <Circle cx={cx} cy={cy} r={r + 22} fill={Clr.white} opacity={0.07} />
      <Circle cx={cx} cy={cy} r={r + 10} fill={Clr.white} opacity={0.08} />
      <Rect width={VIEW_W} height={VIEW_H} fill={t.sun} mask={`url(#${id}m)`} />
    </>
  );
}

/** توهّج الشمس/القمر + الأشعة (الطبقة الأبعد: تُخفَّت عند الغيوم) */
function GlowEls({ id, t, cy }: { id: string; t: PrayerTheme2; cy: number }) {
  const cx = t.discX;
  const warm = !t.night;
  const rays: string[] = [];
  if (t.rays) {
    for (let i = -4; i <= 4; i++) {
      const a = (-90 + i * 13) * (Math.PI / 180);
      const d = 0.07;
      const L = 340;
      rays.push(
        `M${cx} ${cy}L${(cx + Math.cos(a - d) * L).toFixed(0)} ${(cy + Math.sin(a - d) * L).toFixed(0)}L${(
          cx +
          Math.cos(a + d) * L
        ).toFixed(0)} ${(cy + Math.sin(a + d) * L).toFixed(0)}z`,
      );
    }
  }
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={170}>
          <Stop offset="0" stopColor={warm ? "#fff3b0" : "#cfe0ff"} stopOpacity={warm ? 0.7 : 0.4} />
          <Stop offset="1" stopColor={warm ? "#ffd36b" : "#6fa0ff"} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={cx} cy={cy} r={170} fill={`url(#${id}g)`} />
      {rays.map((d, i) => (
        <Path key={i} d={d} fill={Clr.white} opacity={0.08} />
      ))}
    </>
  );
}

/** قرص الشمس (أو الهلال) + شرائح السحب الأفقية + سرب الطيور */
function DiscEls({ id, t, cy }: { id: string; t: PrayerTheme2; cy: number }) {
  const cx = t.discX;
  return (
    <>
      {t.night ? (
        <Moon id={id} t={t} cy={cy} />
      ) : (
        <>
          <Defs>
            <RadialGradient id={`${id}d`} gradientUnits="userSpaceOnUse" cx={cx - 10} cy={cy - 10} r={t.discR * 1.4}>
              <Stop offset="0" stopColor="#fffbe6" />
              <Stop offset="1" stopColor={t.sun} />
            </RadialGradient>
          </Defs>
          <Circle cx={cx} cy={cy} r={t.discR + 18} fill={Clr.white} opacity={0.12} />
          <Circle cx={cx} cy={cy} r={t.discR} fill={`url(#${id}d)`} />
        </>
      )}

      {t.clouds ? (
        <G fill={Clr.white} opacity={0.5}>
          <Rect x={-14} y={150} width={118} height={6} rx={3} />
          <Rect x={30} y={162} width={86} height={5} rx={2.5} />
          <Rect x={262} y={140} width={112} height={6} rx={3} />
          <Rect x={300} y={152} width={70} height={5} rx={2.5} />
        </G>
      ) : null}

      {t.bird ? (
        <G fill="none" stroke={t.bird} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d={`M${cx - 8} ${cy - 34}q4-6 8 0q4-6 8 0`} />
          <Path d={`M${cx + 18} ${cy - 50}q3-5 6 0q3-5 6 0`} />
          <Path d={`M${cx + 30} ${cy - 24}q3-5 6 0q3-5 6 0`} />
          <Path d={`M${cx - 28} ${cy - 56}q3-5 6 0q3-5 6 0`} />
          <Path d={`M${cx + 2} ${cy - 66}q3-4 6 0q3-4 6 0`} />
        </G>
      ) : null}
    </>
  );
}

/** الأفق: جبال بعيدة + قمتان مظلّلتان + تلال + نهر + أشجار صنوبر + ضفتان تلتحمان باللوح السفلي */
function FrontEls({ t }: { t: PrayerTheme2 }) {
  return (
    <>
      {/* امتداد جانبي خارج المساحة الأصلية كي لا تظهر سماء فارغة على الأطراف في الشاشات العريضة */}
      <Path d="M-420 256L-340 206L-260 236L-190 196L-110 232L-50 256Z" fill={t.ridgeMid} />
      <Path d="M380 256L450 200L520 232L600 192L680 236L780 256Z" fill={t.ridgeMid} />
      <Rect x={-420} y={248} width={420} height={52} fill={t.hill} />
      <Rect x={360} y={248} width={420} height={52} fill={t.hill} />
      <Rect x={-420} y={286} width={420} height={14} fill={t.ground} />
      <Rect x={360} y={286} width={420} height={14} fill={t.ground} />
      {/* سلسلة بعيدة */}
      <Path
        d="M-360 226L-320 206L-290 220L-250 200L-210 222L-160 208L-120 224L-80 204L-30 220L0 226L40 206L70 220L110 200L150 222L200 208L240 224L280 204L330 220L360 210L400 224L440 204L480 222L520 208L560 224L600 206L640 220L680 204L720 226L720 256L-360 256Z"
        fill={t.ridgeFar}
      />
      {/* القمة الكبيرة (يسار): جانب مظلّل + وجه مضاء */}
      <Path d="M-50 256L82 124L108 152L126 142L214 256Z" fill={t.peak} />
      <Path d="M82 124L-50 256L70 256L92 200L106 170L108 152Z" fill={t.peakLight} />
      {/* كتلة اليمين */}
      <Path d="M200 256L290 150L312 170L336 146L410 256Z" fill={t.ridgeMid} />
      <Path d="M290 150L200 256L270 256L292 196L312 170Z" fill={t.peakLight} opacity={0.55} />
      {/* التلال القريبة */}
      <Path d="M0 300L0 250Q60 236 130 252L180 240L210 240Q270 262 360 244L360 300Z" fill={t.hill} />
      {/* النهر: ينبع من الوادي ويتّسع نحو الأسفل ويعكس لون السماء */}
      <Path
        d="M178 238L206 238Q230 262 262 282L282 300L130 300Q172 278 182 258Q184 246 178 238Z"
        fill={t.water}
      />
      <Path
        d="M186 252Q204 250 222 262M176 270Q200 268 236 284M160 288Q190 284 214 296"
        fill="none"
        stroke={t.sun}
        strokeWidth={2}
        strokeLinecap="round"
        opacity={t.night ? 0.28 : 0.45}
      />
      {/* أشجار الصنوبر */}
      <Path d={pines(PINES_MID)} fill={t.pine} opacity={0.7} />
      <Path d={pines(PINES_LEFT)} fill={t.pine} />
      <Path d={pines(PINES_RIGHT)} fill={t.pine} />
      {/* ضفتان أماميتان بلون اللوح السفلي */}
      <Path d="M0 300L0 270Q50 262 100 286L120 300Z" fill={t.ground} />
      <Path d="M250 300Q300 270 360 266L360 300Z" fill={t.ground} />
      <Rect y={290} width={VIEW_W} height={10} fill={t.ground} />
    </>
  );
}

/** تعتيم متدرّج من الشفاف إلى لون الأرضية في أسفل الحاوية (لنص أبيض مقروء فوق الجبال) */
export function BottomScrim({ color, from = 0 }: { color: string; from?: number }) {
  const id = cleanId(useId());
  return (
    <FitSvg>
      {(w, h) => (
        <Svg key={`${w}x${h}`} width={w} height={h}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset={from} stopColor={color} stopOpacity={0} />
              <Stop offset={1} stopColor={color} stopOpacity={0.95} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h} fill={`url(#${id})`} />
        </Svg>
      )}
    </FitSvg>
  );
}

type Props = {
  sky: PrayerKey;
  /** screen: المشهد الكامل. card: نسخة لبطاقة اليوم (تقصّ السماء العليا) */
  variant?: "screen" | "card";
};

/** مشهد الصلاة كاملًا في SVG واحد (للبطاقة): سماء + شمس/قمر + جبال وأشجار ونهر */
export function PrayerScene({ sky, variant = "screen" }: Props) {
  const id = cleanId(useId());
  const t = PRAYER_THEMES_2[sky];
  const small = variant === "card";
  // في البطاقة نُنزل القرص قليلًا ليبقى داخل النافذة المقصوصة
  const cy = small ? Math.max(150, Math.min(t.discY, 186)) : t.discY;
  const tt = small ? { ...t, discR: Math.min(t.discR, 40) } : t;
  return (
    <FitSvg style={{ width: "100%", height: "100%" }}>
      {(w, h) => (
        <Svg
          key={`${w}x${h}`}
          width={w}
          height={h}
          viewBox={small ? `0 120 ${VIEW_W} 180` : `0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio={small ? "xMidYMax slice" : "xMidYMax meet"}
        >
          <GlowEls id={id} t={tt} cy={cy} />
          <DiscEls id={id} t={tt} cy={cy} />
          <FrontEls t={tt} />
        </Svg>
      )}
    </FitSvg>
  );
}

// ======================================================================
// نسخة الشاشة المقسّمة إلى طبقات: تتيح وضع غيوم الطقس بين الشمس/القمر وأفق الجبال،
// وتخفيت التوهّج بسلاسة. كلها تشترك في نفس الصندوق والمقياس.
// ======================================================================

/** صندوق SVG مطابق لمقاس PrayerScene يملأ الحاوية، لتتراكب الطبقات بالتطابق التام */
function LayerBox({ children }: { children: ReactNode }) {
  return (
    <FitSvg>
      {(w, h) => (
        <Svg key={`${w}x${h}`} width={w} height={h} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="xMidYMax meet">
          {children}
        </Svg>
      )}
    </FitSvg>
  );
}

/** توهّج الشمس/القمر + الأشعة */
export const SceneGlow = memo(function SceneGlow({ sky }: { sky: PrayerKey }) {
  const id = cleanId(useId());
  const t = PRAYER_THEMES_2[sky];
  return (
    <LayerBox>
      <GlowEls id={id} t={t} cy={t.discY} />
    </LayerBox>
  );
});

/** قرص الشمس أو هلال القمر + شرائح السحب والطيور */
export const SceneDisc = memo(function SceneDisc({ sky }: { sky: PrayerKey }) {
  const id = cleanId(useId());
  const t = PRAYER_THEMES_2[sky];
  return (
    <LayerBox>
      <DiscEls id={id} t={t} cy={t.discY} />
    </LayerBox>
  );
});

/** الأفق: الجبال والتلال والنهر والأشجار */
export const SceneFront = memo(function SceneFront({ sky }: { sky: PrayerKey }) {
  const t = PRAYER_THEMES_2[sky];
  return (
    <LayerBox>
      <FrontEls t={t} />
    </LayerBox>
  );
});
