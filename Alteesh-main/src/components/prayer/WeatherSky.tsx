import { memo, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { Birds } from "./sky/Birds";
import { Drift, cloudPal, cloudSpecs } from "./sky/Clouds";
import { Flash, Fog } from "./sky/FogFlash";
import { Rain, Snow } from "./sky/Precip";
import { ENTER, EXIT, type SkyLayerProps } from "./sky/shared";

/**
 * سماء الطقس المتحرّكة لشاشة الصلاة.
 *
 * مبدأ السلاسة: كل شيء يتحرّك بـ transform على خيط الواجهة (Reanimated) فوق رسوم SVG تُرسم مرة واحدة؛
 * لا إعادة رسم لكل إطار ولا setState. المطر والثلج بلاطات متكرّرة تنزلق بلا درز،
 * والغيوم تنجرف بسرعات مختلفة لعمق بصري، والتغيّر بين حالتين يتم بتلاشٍ متقاطع.
 *
 * طبقتان: WeatherBehind (غيوم وطيور) خلف أفق المباني، وWeatherFront (مطر/ثلج/ضباب/برق) أمامه.
 */

export type { SkyLayerProps };

/** الطبقة الخلفية: غيوم وطيور (خلف أفق المباني وفوق الشمس/القمر) */
export const WeatherBehind = memo(function WeatherBehind(props: SkyLayerProps) {
  const reduced = useReducedMotion();
  const { kind, level, wind, night, width, zoneTop, zoneBottom, ambient, birds } = props;
  const specs = useMemo(
    () => cloudSpecs({ kind, level, wind, night, width, height: 0, zoneTop, zoneBottom, ambient }),
    [kind, level, wind, night, width, zoneTop, zoneBottom, ambient],
  );
  const pal = cloudPal(kind, night, !!ambient);
  const showBirds = !!birds && !night && (kind === "clear" || kind === "partly");
  if (specs.length === 0 && !showBirds) return null;
  return (
    <Animated.View key={kind} pointerEvents="none" entering={ENTER} exiting={EXIT} style={StyleSheet.absoluteFill}>
      {pal.op > 0 ? specs.map((s) => <Drift key={s.key} spec={s} W={width} pal={pal} reduced={reduced} />) : null}
      {showBirds ? <Birds W={width} y={zoneTop + (zoneBottom - zoneTop) * 0.12} reduced={reduced} /> : null}
    </Animated.View>
  );
});

/** الطبقة الأمامية: مطر/ثلج/ضباب/برق تعبر فوق أفق المباني */
export const WeatherFront = memo(function WeatherFront(props: SkyLayerProps) {
  const reduced = useReducedMotion();
  const { kind, width: W, zoneTop, zoneBottom } = props;
  if (kind === "clear" || kind === "partly" || kind === "cloudy") return null;
  const rainy = kind === "rain" || kind === "drizzle" || kind === "storm";
  return (
    <Animated.View key={kind} pointerEvents="none" entering={ENTER} exiting={EXIT} style={StyleSheet.absoluteFill}>
      {rainy && !reduced ? <Rain p={props} /> : null}
      {kind === "snow" ? <Snow p={props} /> : null}
      <Fog p={props} reduced={reduced} />
      {kind === "storm" ? (
        <>
          <Flash delay={3600} cycle={11500} x={0.3} W={W} zoneTop={zoneTop} zoneBottom={zoneBottom} reduced={reduced} />
          <Flash delay={8300} cycle={11500} x={0.7} W={W} zoneTop={zoneTop} zoneBottom={zoneBottom} reduced={reduced} />
        </>
      ) : null}
    </Animated.View>
  );
});
