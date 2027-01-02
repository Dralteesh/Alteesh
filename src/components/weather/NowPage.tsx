import { View } from "react-native";
import type { DayPoint, HourPoint, Weather } from "@/lib/forecast/weather";
import { rainSoon, severeAlerts, type Units } from "@/lib/forecast/weatherInsights";
import { AlertBanners } from "@/components/weather/AlertBanners";
import { HeroCard } from "@/components/weather/HeroCard";
import { HourPanel, type HourTab } from "@/components/weather/HourPanel";

type Props = {
  w: Weather;
  H: number;
  topPad: number;
  botPad: number;
  side: number;
  land: boolean;
  sky: [string, string];
  code: number;
  isDay: boolean;
  temp: number;
  T: (c: number) => string;
  showNow: boolean;
  pick: HourPoint;
  todayKey: string;
  today: DayPoint | undefined;
  units: Units;
  pop: number;
  alerts: ReturnType<typeof severeAlerts>;
  rain: ReturnType<typeof rainSoon> | null;
  tab: HourTab;
  pickTab: (t: HourTab) => void;
  goPage: (p: number) => void;
  hourList: { h: HourPoint; i: number }[];
  sel: number;
  setSel: (i: number) => void;
};

/** الصفحة 1: الآن + الساعات. أفقيًا: عمودان (البطل | التنبيهات + الساعات)، عموديًا: كلها في عمود */
export function NowPage(p: Props) {
  const { w, H, topPad, botPad, side, land } = p;
  const banners = <AlertBanners w={w} alerts={p.alerts} rain={p.rain} />;
  const hero = <HeroCard w={w} sky={p.sky} land={land} H={H} code={p.code} isDay={p.isDay} temp={p.temp} T={p.T} showNow={p.showNow} pick={p.pick} todayKey={p.todayKey} today={p.today} units={p.units} pop={p.pop} />;
  const hours = <HourPanel w={w} tab={p.tab} pickTab={p.pickTab} goPage={p.goPage} hourList={p.hourList} sel={p.sel} setSel={p.setSel} T={p.T} />;
  return (
    <View style={{ height: H, paddingTop: topPad, paddingBottom: botPad, paddingHorizontal: 16 + side, gap: 12, flexDirection: land ? "row" : "column" }}>
      {land ? (
        <>
          <View style={{ flex: 1 }}>{hero}</View>
          <View style={{ flex: 1, gap: 12, justifyContent: "center" }}>
            {banners}
            {hours}
          </View>
        </>
      ) : (
        <>
          {banners}
          {hero}
          {hours}
        </>
      )}
    </View>
  );
}
