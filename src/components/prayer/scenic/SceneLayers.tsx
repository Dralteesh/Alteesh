import { StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { SceneDisc, SceneFront, SceneGlow } from "@/components/prayer/PrayerScene2";
import { CrossSky, Fade } from "@/components/prayer/SkyFx";
import { StarField } from "@/components/prayer/StarField";
import { WeatherBehind, WeatherFront, type SkyLayerProps } from "@/components/prayer/WeatherSky";
import type { PrayerTheme2 } from "@/constants/prayerThemes2";
import type { SkyDim } from "@/lib/forecast/skyWeather";
import type { PrayerKey } from "@/types";

type Props = {
  focused: boolean;
  sky: PrayerKey;
  theme: PrayerTheme2;
  skyColors: React.ComponentProps<typeof CrossSky>["colors"];
  dim: SkyDim;
  sceneBox: ViewStyle;
  layer: SkyLayerProps;
};

/** السماء والنجوم والشمس/القمر والغيوم والجبال والطقس (كل ما خلف النصوص) */
export function SceneLayers({ focused, sky, theme, skyColors, dim, sceneBox, layer }: Props) {
  return (
    <>
      <CrossSky colors={skyColors} />
      {theme.night ? (
        <Animated.View
          key="stars"
          pointerEvents="none"
          entering={FadeIn.duration(1500)}
          exiting={FadeOut.duration(1500)}
          style={StyleSheet.absoluteFill}
        >
          <Fade to={dim.stars}>
            <StarField count={22} />
          </Fade>
        </Animated.View>
      ) : null}

      {/* الشمس/القمر وتوهّجهما (يخفتان بسلاسة خلف الغيوم) */}
      <View pointerEvents="none" style={sceneBox}>
        <Fade to={dim.glow}>
          <SceneGlow sky={sky} />
        </Fade>
        <Fade to={dim.disc}>
          <SceneDisc sky={sky} />
        </Fade>
      </View>

      {/* الغيوم: بين الشمس والجبال (الطيور مرسومة داخل المشهد) */}
      {focused ? <WeatherBehind {...layer} ambient={theme.clouds} birds={false} /> : null}

      {/* الجبال والتلال والنهر والأشجار */}
      <View pointerEvents="none" style={sceneBox}>
        <SceneFront sky={sky} />
      </View>

      {/* المطر والثلج والضباب والبرق: فوق كل شيء ما عدا النصوص */}
      {focused ? <WeatherFront {...layer} /> : null}
    </>
  );
}
