import { BLoading } from "@/components/bento/kit";
import { Pressable } from "@/components/ui/Press";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, ScrollView, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { CitiesSheet } from "@/components/weather/CitiesSheet";
import { DetailsPage } from "@/components/weather/DetailsPage";
import { NowPage } from "@/components/weather/NowPage";
import { OptionsSheet } from "@/components/weather/OptionsSheet";
import { PurpleToday } from "@/components/weather/PurpleToday";
import { WeatherHeader } from "@/components/weather/WeatherHeader";
import { WeekPage } from "@/components/weather/WeekPage";
import { W } from "@/components/weather/weatherBits";
import { HOURS_SHOWN, isDayAt, skyOf } from "@/components/weather/weatherUtils";
import { Text, keepSizes } from "@/components/ui/Text";
import { DS } from "@/design/tokens";
import { clearWeatherReturn, takeWeatherReturn } from "@/lib/forecast/navReturn";
import { kindOf, type Weather } from "@/lib/forecast/weather";
import { buildAdvice, fmtTemp, moonPhase, rainSoon, severeAlerts, weatherGear } from "@/lib/forecast/weatherInsights";
import { useOnFabRequest } from "@/store/ui/useFabRequest";
import { useWeather } from "@/store/personal/useWeather";

/**
 * شاشة الطقس: تحمل الحالة (المدينة، الساعة المختارة، الصفحة الحالية) وتوزّع العرض على مكوّنات `components/weather/`:
 * الصفحة 1 NowPage، الصفحة 2 PurpleToday، الصفحة 3 WeekPage، الصفحة 4 DetailsPage، والترويسة والنوافذ.
 */
function WeatherScreen() {
  const insets = useSafeAreaInsets();
  // الوضع الأفقي: هوامش أقل وعمودان في الصفحات بدل صفحات رأسية مضغوطة
  const { width: winW, height: winH } = useWindowDimensions();
  const land = winW > winH;
  const side = Math.max(insets.left, insets.right);
  const router = useRouter();
  const units = useWeather((s) => s.units);
  const rainAlert = useWeather((s) => s.rainAlert);
  const severeAlert = useWeather((s) => s.severeAlert);
  const setUnits = useWeather((s) => s.setUnits);
  const setAlerts = useWeather((s) => s.setAlerts);
  const cities = useWeather((s) => s.cities);
  const index = useWeather((s) => s.index);
  const cache = useWeather((s) => s.cache);
  const loading = useWeather((s) => s.loading);
  const error = useWeather((s) => s.error);
  const refresh = useWeather((s) => s.refresh);
  const setIndex = useWeather((s) => s.setIndex);
  const addCity = useWeather((s) => s.addCity);
  const removeCity = useWeather((s) => s.removeCity);

  const city = cities[index] ?? cities[0];
  const w: Weather | undefined = cache[city.id];

  const [focused, setFocused] = useState(true);
  const routerRef = useRef(router);
  routerRef.current = router;
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      refresh();
      // إن فُتح الطقس من سماء الصلاة يعود زر الرجوع إليها بدل الرئيسية
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        const to = takeWeatherReturn();
        if (!to) return false;
        routerRef.current.navigate(to as never);
        return true;
      });
      return () => {
        setFocused(false);
        sub.remove();
        clearWeatherReturn();
      };
    }, [refresh]),
  );

  const [sel, setSel] = useState(0);
  const [tab, setTab] = useState<"today" | "tomorrow">("today");
  const [sheet, setSheet] = useState(false);
  // الضغط المطوّل على الزر العائم = قائمة المدن
  useOnFabRequest("weather", () => setSheet(true));
  const [optSheet, setOptSheet] = useState(false);
  const [daysCount, setDaysCount] = useState(7);
  const [H, setH] = useState(0);
  const [page, setPage] = useState(0);
  const pager = useRef<ScrollView>(null);
  useEffect(() => {
    setSel(0);
    setTab("today");
  }, [city.id]);
  const T = (c: number) => fmtTemp(c, units);

  // الساعات من الساعة الحالية فصاعدًا
  const hours = useMemo(() => {
    if (!w) return [];
    const key = w.now.time.slice(0, 13);
    let i = w.hours.findIndex((h) => h.time.slice(0, 13) === key);
    if (i < 0) i = 0;
    return w.hours.slice(i, i + HOURS_SHOWN);
  }, [w]);

  const todayKey = w?.now.time.slice(0, 10) ?? "";
  const tomorrowKey = w?.days[1]?.date ?? "";
  const hourList = useMemo(
    () => hours.map((h, i) => ({ h, i })).filter(({ h }) => h.time.slice(0, 10) === (tab === "today" ? todayKey : tomorrowKey)),
    [hours, tab, todayKey, tomorrowKey],
  );

  const pick = hours[Math.min(sel, Math.max(hours.length - 1, 0))];
  const showNow = !w || sel === 0 || !pick;
  const code = w ? (showNow ? w.now.code : pick.code) : 0;
  const temp = w ? (showNow ? w.now.temp : pick.temp) : 0;
  const isDay = w ? (showNow ? w.now.isDay : isDayAt(pick.time, w.days, w.now.isDay)) : true;
  const pop = w ? (showNow ? (hours[0]?.pop ?? 0) : pick.pop) : 0;
  const sky = skyOf(kindOf(code), isDay);
  const today = w?.days[0];
  const tmr = w?.days[1];

  const shownDays = w ? w.days.slice(0, daysCount) : [];
  const weekLo = shownDays.length ? Math.min(...shownDays.map((d) => d.min)) : 0;
  const weekHi = shownDays.length ? Math.max(...shownDays.map((d) => d.max)) : 1;
  const alerts = w ? severeAlerts(w) : [];
  const rain = w ? rainSoon(w) : null;
  const advice = w ? buildAdvice(w, T, city.name) : [];
  const gear = w ? weatherGear(w) : "none";
  const moon = moonPhase(new Date());

  const goPage = (p: number) => {
    pager.current?.scrollTo({ y: p * H, animated: true });
    setPage(p);
  };
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (H > 0) setPage(Math.round(e.nativeEvent.contentOffset.y / H));
  };

  const pickTab = (t: "today" | "tomorrow") => {
    setTab(t);
    if (t === "today") setSel(0);
    else {
      const first = hours.findIndex((h) => h.time.slice(0, 10) === tomorrowKey && h.time.slice(11, 13) >= "12");
      const any = hours.findIndex((h) => h.time.slice(0, 10) === tomorrowKey);
      setSel(first >= 0 ? first : Math.max(any, 0));
    }
  };

  const topPad = land ? insets.top + 52 : insets.top + 62;
  const botPad = land ? Math.max(insets.bottom, 8) + 8 : Math.max(insets.bottom, 10) + 96;

  return (
    <View style={{ flex: 1, backgroundColor: DS.night }}>
      {focused ? <StatusBar style="light" /> : null}
      {/* توهّج السماء خلف الشاشة */}
      <View pointerEvents="none" style={{ position: "absolute", top: -170, alignSelf: "center", width: 520, height: 420, borderRadius: 260, backgroundColor: sky[0], opacity: 0.28 }} />

      <WeatherHeader top={insets.top} side={side} cities={cities} index={index} city={city} loading={loading} w={w} setIndex={setIndex} setSheet={setSheet} setOptSheet={setOptSheet} />

      {!w ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 30 }}>
          {loading ? (
            <BLoading color={W} />
          ) : (
            <>
              <Ionicons name="cloud-offline-outline" size={44} color={W} />
              <Text style={{ color: W, textAlign: "center" }}>{error ?? "لا بيانات بعد"}</Text>
              <Pressable onPress={() => refresh(true)} style={{ backgroundColor: DS.accent, borderRadius: 20, paddingHorizontal: 22, paddingVertical: 10 }}>
                <Text w="bold" style={{ color: W }}>
                  إعادة المحاولة
                </Text>
              </Pressable>
            </>
          )}
        </View>
      ) : (
        <View style={{ flex: 1 }} onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))}>
          {H > 0 ? (
            <ScrollView keyboardShouldPersistTaps="handled" ref={pager} pagingEnabled showsVerticalScrollIndicator={false} onMomentumScrollEnd={onEnd} bounces={false} decelerationRate="fast">
              <NowPage
                w={w}
                H={H}
                topPad={topPad}
                botPad={botPad}
                side={side}
                land={land}
                sky={sky}
                code={code}
                isDay={isDay}
                temp={temp}
                T={T}
                showNow={showNow}
                pick={pick}
                todayKey={todayKey}
                today={today}
                units={units}
                pop={pop}
                alerts={alerts}
                rain={rain}
                tab={tab}
                pickTab={pickTab}
                goPage={goPage}
                hourList={hourList}
                sel={sel}
                setSel={setSel}
              />

              {/* ───────── الصفحة 2: اليوم (نيلي) ───────── */}
              <View style={{ height: H }}>
                <PurpleToday
                  w={w}
                  cityName={city.name}
                  units={units}
                  T={T}
                  hours={hours}
                  sel={sel}
                  setSel={setSel}
                  code={code}
                  temp={temp}
                  isDay={isDay}
                  dayAt={(iso) => isDayAt(iso, w.days, true)}
                  onWeek={() => goPage(2)}
                  topPad={topPad}
                  botPad={botPad}
                />
              </View>

              <WeekPage w={w} H={H} topPad={topPad} botPad={botPad} side={side} land={land} tmr={tmr} T={T} daysCount={daysCount} setDaysCount={setDaysCount} shownDays={shownDays} weekLo={weekLo} weekHi={weekHi} />

              <DetailsPage w={w} city={city} H={H} topPad={topPad} botPad={botPad} T={T} today={today} units={units} hours={hours} sel={sel} setSel={setSel} setTab={setTab} refresh={refresh} loading={loading} error={error} moon={moon} gear={gear} advice={advice} />
            </ScrollView>
          ) : null}

              {/* مؤشر الصفحات العمودي */}
              <View pointerEvents="box-none" style={{ position: "absolute", end: 6, top: 0, bottom: 0, justifyContent: "center", gap: 8, zIndex: 15 }}>
                {[0, 1, 2, 3].map((p) => (
                  <Pressable key={p} hitSlop={8} onPress={() => goPage(p)}>
                    <View style={{ width: 5, height: page === p ? 22 : 7, borderRadius: 3, backgroundColor: W, opacity: page === p ? 0.95 : 0.35 }} />
                  </Pressable>
                ))}
              </View>
            </View>
          )}

      <OptionsSheet visible={optSheet} onClose={() => setOptSheet(false)} units={units} setUnits={setUnits} rainAlert={rainAlert} severeAlert={severeAlert} setAlerts={setAlerts} />

      <CitiesSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        cities={cities}
        index={index}
        onPick={(i) => {
          setIndex(i);
          setSheet(false);
        }}
        onAdd={(c) => {
          addCity(c);
          setSheet(false);
        }}
        onRemove={removeCity}
      />
    </View>
  );
}

export default keepSizes(WeatherScreen);
