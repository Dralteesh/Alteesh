import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useCallback, useEffect, useMemo, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PrayerToolsSheet } from "@/components/prayer/PrayerToolsSheet";
import { PrayerPanel } from "@/components/prayer/scenic/PrayerPanel";
import { SceneLayers } from "@/components/prayer/scenic/SceneLayers";
import { AdhanDua, inAdhanWindow } from "@/components/prayer/AdhanDua";
import { ScenicHeader } from "@/components/prayer/scenic/ScenicHeader";
import { WeatherBadge } from "@/components/prayer/scenic/WeatherBadge";
import { PRAYER_THEMES_2, skyKey2 } from "@/constants/prayerThemes2";
import { useNow } from "@/hooks/schedule/useNow";
import { combine, todayISO } from "@/lib/common/dates";
import { setWeatherReturn } from "@/lib/forecast/navReturn";
import { dimOf, skyWeatherOf, tintSky } from "@/lib/forecast/skyWeather";
import { getPrayerTimes, nextPrayer } from "@/lib/islamic/prayer";
import { usePrayerTools } from "@/store/prayer/usePrayerTools";
import { useSettings } from "@/store/settings/useSettings";
import { useWeather } from "@/store/personal/useWeather";

export function PrayerScreenScenic() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // الشاشة تتجدد كل 15 ثانية (يكفي لتغيّر الصلاة والسماء)؛ العدّاد والمدار لهما ساعتهما الخاصة (LiveCountdown/LiveRing)
  // حتى لا تُعاد رسم الشاشة كلها كل ثانية فتتأخر الضغطات
  const now = useNow(15_000);
  const prayerMethod = useSettings((s) => s.prayerMethod);
  const madhab = useSettings((s) => s.madhab);
  const prayerAdjust = useSettings((s) => s.prayerAdjust);
  const location = useSettings((s) => s.location);

  // ضغط مطوّل على تبويب الصلاة يفتح نافذة الأدوات (حتى لو كانت الشاشة تُفتح للتو)
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsPending = usePrayerTools((s) => s.pending);
  const consumeTools = usePrayerTools((s) => s.consume);
  useEffect(() => {
    if (toolsPending) {
      setToolsOpen(true);
      consumeTools();
    }
  }, [toolsPending, consumeTools]);

  // الشاشة داكنة: نجعل أيقونات شريط الحالة فاتحة وهي ظاهرة فقط
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      // نجدّد الطقس المنتهي فقط (يُستخدم لسماء الصلاة)
      useWeather.getState().refreshAll().catch(() => {});
      return () => setFocused(false);
    }, []),
  );

  // طقس مدينتك الأولى يلوّن السماء ويحرّكها
  const wx = useWeather((s) => (s.cities[0] ? s.cache[s.cities[0].id] : undefined));
  const units = useWeather((s) => s.units);

  const [iso, setIso] = useState(todayISO());
  const isToday = iso === todayISO();

  const times = useMemo(
    () => getPrayerTimes(combine(iso, "12:00"), { prayerMethod, madhab, prayerAdjust }),
    [iso, prayerMethod, madhab, prayerAdjust, location],
  );

  const minuteKey = Math.floor(now.getTime() / 60000);
  const next = useMemo(
    () => nextPrayer(new Date(), { prayerMethod, madhab, prayerAdjust }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [minuteKey, prayerMethod, madhab, prayerAdjust, location],
  );
  const sky = useMemo(
    () => skyKey2(new Date(), { prayerMethod, madhab, prayerAdjust }, next.key),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [minuteKey, prayerMethod, madhab, prayerAdjust, location, next.key],
  );
  const theme = PRAYER_THEMES_2[sky];
  const lightInk = theme.ink === Clr.white || theme.ink === Clr.white;
  const chipBg = lightInk ? "rgba(255,255,255,0.2)" : "rgba(16,49,90,0.1)";

  const sw = useMemo(
    () => skyWeatherOf(wx, minuteKey * 60000),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wx, minuteKey],
  );
  const wKind = sw.kind;
  const wLevel = sw.level;
  const wWind = sw.wind;
  const skyColors = useMemo(() => tintSky(theme.sky, { kind: wKind, level: wLevel, wind: wWind }, theme.night), [theme, wKind, wLevel, wWind]);
  const dim = dimOf(wKind);
  const wxFresh = !!wx && minuteKey * 60000 - wx.fetchedAt < 3 * 60 * 60 * 1000;

  const openWeather = useCallback(() => {
    // نعرض مدينتك الأولى (التي تلوّن السماء) ونعود إلى الصلاة بزر الرجوع
    useWeather.getState().setIndex(0);
    setWeatherReturn("/prayer");
    router.push("/weather" as never);
  }, [router]);

  // اللوح السفلي يتحدد ارتفاعه بمحتواه، والمشهد يستند إليه ويدخل تحته قليلًا
  const [panelH, setPanelH] = useState(330);
  // ارتفاع الترويسة + العدّاد (يُقاس فعليًا)
  const [topH, setTopH] = useState(250);

  // المشهد يُحجَّم بحيث يبدأ مدار التقدّم دائمًا تحت العدّاد فلا يحجب الشمس أو القمر
  const SCENE_W = 360;
  const SCENE_H = 300;
  const RING_TOP = theme.discY - theme.discR - 10; // أعلى نقطة في القرص وتوهّجه (بوحدات المشهد)
  // الوضع الأفقي: السماء والعدّاد في جهة، ولوح الصلوات عمود جانبي قابل للتمرير في الجهة الأخرى
  const land = width > height;
  const side = Math.max(insets.left, insets.right); // هامش النتوء/الإيماءات
  const panelW = land ? Math.min(Math.round(width * 0.46), 440) : width;
  const skyW = land ? width - panelW : width;
  const sceneGap = land ? 16 : panelH - 40; // المسافة بين أسفل المشهد وأسفل الشاشة
  const sceneBottom = height - sceneGap; // الحافة السفلية للمشهد (إحداثي الشاشة)
  const fitScale = (sceneBottom - topH - 6) / (SCENE_H - RING_TOP);
  const scale = Math.max(0.5, Math.min(skyW / SCENE_W, fitScale));
  const sceneH = SCENE_H * scale;
  // حدود نطاق الغيوم: من أسفل العدّاد إلى خط الأفق (سطوح المباني)
  const sceneTop = height - sceneGap - sceneH;
  const zoneTop = Math.round(topH + 6);
  const zoneBottom = Math.max(zoneTop + 80, Math.round(sceneTop + 168 * scale));
  const sceneBox = land
    ? ({ position: "absolute", start: 0, width: skyW, bottom: sceneGap, height: sceneH } as const)
    : ({ position: "absolute", left: 0, right: 0, bottom: sceneGap, height: sceneH } as const);
  const layer = {
    kind: wKind,
    level: wLevel,
    wind: wWind,
    night: theme.night,
    width: Math.round(width),
    height: Math.round(height),
    zoneTop,
    zoneBottom,
  };

  return (
    <View style={{ flex: 1 }}>
      {focused ? <StatusBar style={lightInk ? "light" : "dark"} /> : null}
      <SceneLayers focused={focused} sky={sky} theme={theme} skyColors={skyColors} dim={dim} sceneBox={sceneBox} layer={layer} />

      <ScenicHeader
        theme={theme}
        chipBg={chipBg}
        next={next}
        top={insets.top}
        side={side}
        land={land}
        panelW={panelW}
        onOpenWeather={openWeather}
        onOpenTools={() => setToolsOpen(true)}
        onLayoutHeight={setTopH}
      />

      {/* السماء نفسها: الضغط عليها يفتح الطقس */}
      <Pressable style={{ flex: 1 }} onPress={openWeather} accessibilityLabel="فتح الطقس" />

      <WeatherBadge wx={wx} fresh={wxFresh} units={units} bottom={land ? 20 : panelH + 10} start={16 + side} onPress={openWeather} />

      {/* اللوح السفلي: قائمة الصلوات كخطّ زمني، بلون أرضية المشهد ليلتحم بالجبال */}
      <View
        onLayout={(e) => setPanelH(e.nativeEvent.layout.height)}
        style={
          land
            ? {
                position: "absolute",
                top: insets.top + 8,
                bottom: 8,
                end: 8 + side,
                width: panelW - 16 - side,
                backgroundColor: theme.ground,
                borderRadius: 28,
                paddingTop: 14,
                paddingHorizontal: 16,
                paddingBottom: 10,
              }
            : {
                backgroundColor: theme.ground,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                paddingTop: 14,
                paddingHorizontal: 18,
                // مساحة للشريط السفلي العائم
                paddingBottom: 12 + 86 + insets.bottom,
              }
        }
      >
        <PrayerPanel iso={iso} setIso={setIso} isToday={isToday} times={times} next={next} now={now} theme={theme} land={land} />
      </View>
      {/* دعاء الشخصية في أول 10 دقائق بعد الأذان، تحت الأزرار العلوية (وعلى الجهة المقابلة للوحة في الأفقي) */}
      {isToday && inAdhanWindow(next, now) ? <AdhanDua width={64} style={land ? { start: 16 + side, end: undefined, top: insets.top + 64 } : { end: 16 + side, top: insets.top + 64 }} /> : null}
      <PrayerToolsSheet visible={toolsOpen} onClose={() => setToolsOpen(false)} />
    </View>
  );
}
