import { useRef, useState, type ReactNode } from "react";
import { Alert, I18nManager, Image, PanResponder, Platform, Pressable as RNPressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { useRole } from "@/hooks/clinic/useRole";
import { findClashes } from "@/lib/schedule/conflicts";
import { capsuleColors, roadIcon } from "@/lib/theme/roadStyle";
import { useClinic } from "@/store/clinic/useClinic";
import { useToast } from "@/store/ui/useToast";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { ProcedureGlyph } from "@/components/clinic/tools/ProcedureIcon";
import { TimelinePrefsPanel } from "@/components/home/TimelinePrefsPanel";
import { Sheet } from "@/components/ui/Sheet";
import { DAYS_SHORT } from "@/constants/arabic";
import { TYPE_META } from "@/constants/shiftTypes";
import { Clr } from "@/design/ui";
import { useTheme } from "@/hooks/ui/useTheme";
import { agendaFor, type AgendaInput, type AgendaItem } from "@/lib/schedule/agenda";
import { addDays, fromISO, relativeDay, todayISO, toMinutes, weekdayOf } from "@/lib/common/dates";
import { useQuickAdd } from "@/store/ui/useQuickAdd";
import { DEFAULT_TIMELINE, useSettings } from "@/store/settings/useSettings";

const ART: Record<string, number> = {
  exam: require("../../../assets/road/exam.png"),
  filling: require("../../../assets/road/filling.png"),
  rct: require("../../../assets/road/rct.png"),
  extraction: require("../../../assets/road/extraction.png"),
  cleaning: require("../../../assets/road/cleaning.png"),
  ortho: require("../../../assets/road/ortho.png"),
  crown: require("../../../assets/road/crown.png"),
  implant: require("../../../assets/road/implant.png"),
  whitening: require("../../../assets/road/whitening.png"),
  followup: require("../../../assets/road/followup.png"),
  gap: require("../../../assets/road/gap.png"),
  maxillo: require("../../../assets/road/maxillo.png"),
  chair: require("../../../assets/road/chair.png"),
  personal: require("../../../assets/road/personal.png"),
};
const ROAD = "#4FB9E3";
const DEEP = "#0E6FA5";

type Props = {
  selected: string;
  onSelect: (iso: string) => void;
  onOpenCalendar: () => void;
  onOpenItem: (it: AgendaItem) => void;
  input: AgendaInput;
  nowMin: number;
  /** يوقف تمرير الشاشة أثناء السحب */
  onLock?: (locked: boolean) => void;
};
type Stop = { it: AgendaItem; s: number; e: number } | { it: null; s: number; e: number };

const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const dur = (m: number) => [m >= 60 ? `${Math.floor(m / 60)} س` : "", m % 60 ? `${m % 60} د` : ""].filter(Boolean).join(" ");

/** محطات اليوم بالترتيب، مع محطة «فراغ» عند وجود ساعة فارغة أو أكثر (الدوام الطويل لا يُحسب) */
function stopsFor(items: AgendaItem[], longMin: number): Stop[] {
  const sorted = items
    .map((it) => {
      const s = it.continuation ? 0 : toMinutes(it.startTime);
      const end = it.endsNextDay ? 1440 : toMinutes(it.endTime);
      return { it, s, e: end > s ? end : Math.min(1440, s + 30) };
    })
    .sort((a, b) => a.s - b.s);
  const out: Stop[] = [];
  let busyTo = -1;
  for (const p of sorted) {
    const short = p.e - p.s < longMin;
    if (short && busyTo >= 0 && p.s - busyTo >= 60) out.push({ it: null, s: busyTo, e: p.s });
    if (short) busyTo = Math.max(busyTo, p.e);
    out.push(p);
  }
  return out;
}

type Drop = (dx: number, dy: number, x: number, y: number) => void;

/** محطة قابلة للسحب: ضغط مطوّل ثم تحريك */
function Station({ top, can, onPress, onDrop, onDrag, onLock, children }: { top: number; can: boolean; onPress: () => void; onDrop: Drop; onDrag: (dx: number | null) => void; onLock?: (l: boolean) => void; children: (press: object, dy: number) => ReactNode }) {
  const [off, setOff] = useState<{ x: number; y: number } | null>(null);
  const armed = useRef(false);
  const panning = useRef(false);
  const cb = useRef({ onDrop, onDrag, onLock });
  cb.current = { onDrop, onDrag, onLock };
  const end = () => {
    armed.current = panning.current = false;
    setOff(null);
    cb.current.onDrag(null);
    cb.current.onLock?.(false);
  };
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: () => armed.current,
      onPanResponderGrant: () => { panning.current = true; },
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => { setOff({ x: g.dx, y: g.dy }); cb.current.onDrag(g.dx); },
      onPanResponderRelease: (_, g) => { end(); cb.current.onDrop(g.dx, g.dy, g.moveX, g.moveY); },
      onPanResponderTerminate: end,
    }),
  ).current;
  const press = {
    onPress,
    delayLongPress: 250,
    onLongPress: can ? () => { armed.current = true; setOff({ x: 0, y: 0 }); cb.current.onLock?.(true); } : undefined,
    onPressOut: () => { setTimeout(() => { if (armed.current && !panning.current) end(); }, 60); },
  };
  return (
    <View {...pan.panHandlers} pointerEvents="box-none" style={{ position: "absolute", top: top - 42, start: 0, end: 0, height: 84, zIndex: off ? 20 : 2, transform: [{ translateX: off && Math.abs(off.y) >= Math.abs(off.x) ? off.x : 0 }, { translateY: off?.y ?? 0 }, { scale: off ? 1.04 : 1 }] }}>
      {children(press, off && Math.abs(off.y) >= Math.abs(off.x) ? off.y : 0)}
    </View>
  );
}

const shifted = (p: Stop, dy: number) => Math.max(0, Math.min(1440 - (p.e - p.s), p.s + Math.round(dy / 12) * 15));

/** الخط الزمني بشكل طريق متعرّج: كبسولات متبادلة الجانبين تُسحب لتغيير الوقت أو اليوم */
export function RoadTimeline({ selected, onSelect, onOpenCalendar, onOpenItem, input, nowMin, onLock }: Props) {
  useTheme();
  const [w, setW] = useState(0);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const tl = useSettings((s) => s.timeline);
  const procedures = useProcedures();
  const typeColors = useSettings((s) => s.typeColors);
  const update = useClinic((s) => s.updateAppointment);
  const rw = useRole().can("clinic_appointments", true);
  const strip = useRef<View>(null);
  const today = todayISO();
  const stops = stopsFor(agendaFor(selected, input), tl.longHours * 60);
  const rtl = Platform.OS === "web" || I18nManager.isRTL;
  const saveSettings = useSettings((s) => s.update);
  // السحب الجانبي للكبسولة يعمّق الطريق أو يقلّله
  const [dragRx, setDragRx] = useState<number | null>(null);
  const base = tl.roadDepth ?? 46;
  const depthFor = (right: boolean, dx: number) => Math.max(30, Math.min(110, base + (right ? -dx : dx)));
  const rx = dragRx ?? base;
  const ry = tl.roadSpread ?? 46;
  const cx = w / 2;
  const height = 40 + 2 * ry * stops.length;
  /** موضع فيزيائي من اليسار إلى خاصية start */
  const at = (left: number, width: number) => ({ start: rtl ? w - left - width : left, width });

  let path = `M ${cx + 30} 0 Q ${cx + 30} 20 ${cx} 20`;
  // أقواس دائرية بنصف قطر ثابت، والزائد من العمق أو العرض خطوط مستقيمة: لا زوايا مهما تغيّرا
  const r = Math.min(rx, ry);
  stops.forEach((_, i) => {
    const side = i % 2;
    const dir = side ? 1 : -1;
    path += ` h ${dir * (rx - r)} a ${r} ${r} 0 0 ${side} ${dir * r} ${r} v ${2 * (ry - r)} a ${r} ${r} 0 0 ${side} ${-dir * r} ${r} h ${-dir * (rx - r)}`;
  });
  const tail = stops.length % 2 ? cx + 30 : cx - 30;
  path += ` Q ${tail} ${height - 20} ${tail} ${height}`;

  const move = (p: Stop & { it: AgendaItem }, date: string, min: number) => {
    const startTime = hhmm(min);
    const prev = { date: selected, startTime: p.it.startTime };
    if (date === prev.date && startTime === prev.startTime) return;
    const apply = () => {
      update(p.it.refId, { date, startTime });
      useToast.getState().show(`نُقل إلى ${relativeDay(date)} ${startTime}`, { tone: "success", action: { label: "تراجع", onPress: () => update(p.it.refId, prev) } });
    };
    const clashes = findClashes(date, startTime, p.e - p.s, input, { appointmentId: p.it.refId });
    if (!clashes.length) return apply();
    Alert.alert("تعارض مع جدولك", `يتقاطع مع: ${clashes.slice(0, 2).map((c) => c.item.title).join("، ")}`, [
      { text: "ضعه رغم التعارض", style: "destructive", onPress: apply },
      { text: "إلغاء", style: "cancel" },
    ]);
  };

  /** الإفلات فوق يوم في الشريط ينقل الموعد إليه، وإلا يتغيّر الوقت */
  const drop = (p: Stop & { it: AgendaItem }, right: boolean, dx: number, dy: number, x: number, y: number) =>
    strip.current?.measureInWindow((sx, sy, sw, sh) => {
      if (y >= sy - 14 && y <= sy + sh + 14) {
        const i = Math.max(0, Math.min(6, Math.floor(((x - sx) / sw) * 7)));
        move(p, addDays(selected, (rtl ? 6 - i : i) - 3), p.s);
      } else if (Math.abs(dx) > Math.abs(dy)) saveSettings({ timeline: { ...tl, roadDepth: Math.round(depthFor(right, dx)) } });
      else move(p, selected, shifted(p, dy));
    });

  /** شعار المحطة: المواعيد حسب الإجراء، وعيادة المشفى كرسي أسنان */
  const artFor = (it: AgendaItem, size: number) => {
    let source = ART[it.type === "maxillo" || it.type === "personal" ? it.type : "chair"];
    if (it.source === "appointment") {
      const colored = tl.roadArt === "color";
      const icon = roadIcon(it.procedure, procedures, !colored);
      if (colored && icon.kind === "asset") return <ProcedureGlyph icon={icon} size={size} />;
      // صورة اختارها المستخدم من المعرض تظهر بألوانها
      if (icon.kind === "image") return <Image source={{ uri: icon.uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
      if (icon.kind === "ionicon") return <Ionicons name={icon.name as keyof typeof Ionicons.glyphMap} size={size} color="#FFFFFF" />;
      source = ART[icon.key] ?? ART.exam;
    }
    return <Image source={source} style={{ width: size, height: size, tintColor: "#FFFFFF" }} />;
  };

  return (
    <View className="bg-surface rounded-[26px] border border-line py-3">
      <View className="flex-row items-center justify-between mb-2 px-3">
        <Pressable onPress={onOpenCalendar} onLongPress={() => setPrefsOpen(true)} delayLongPress={350} accessibilityHint="ضغط مطوّل لضبط الجدول" className="flex-row items-center gap-1.5">
          <Text w="bold" className="text-lg">{relativeDay(selected)}</Text>
          <Ionicons name="calendar-outline" size={17} color={Clr.accent} />
        </Pressable>
        <Pressable onPress={() => useQuickAdd.getState().show(selected)} accessibilityLabel="إضافة" hitSlop={8}>
          <Ionicons name="add-circle" size={32} color={DEEP} />
        </Pressable>
      </View>

      <View ref={strip} collapsable={false} className="flex-row mb-2 px-2">
        {[-3, -2, -1, 0, 1, 2, 3].map((n) => {
          const iso = addDays(selected, n);
          return (
            <Pressable key={n} onPress={() => onSelect(iso)} style={{ flex: 1, alignItems: "center", paddingVertical: 4, borderRadius: 16, backgroundColor: n === 0 ? DEEP : "transparent" }}>
              <Text className="text-[10px]" style={{ color: n === 0 ? Clr.white : undefined }}>{DAYS_SHORT[weekdayOf(iso)]}</Text>
              <Text w="bold" className="text-sm" style={{ color: n === 0 ? Clr.white : iso === today ? DEEP : undefined }}>{fromISO(iso).getDate()}</Text>
            </Pressable>
          );
        })}
      </View>

      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: stops.length ? height : undefined }}>
        {!stops.length ? (
          <Text className="text-center text-muted py-8">لا شيء مجدول. اضغط + للإضافة</Text>
        ) : w > 0 ? (
          <>
            <Svg width={w} height={height} style={{ position: "absolute", top: 0, start: 0 }}>
              <Path d={path} stroke={ROAD} strokeWidth={18} fill="none" />
            </Svg>
            {stops.map((p, i) => {
              const right = i % 2 === 0;
              const it = p.it;
              // الكبسولة ودائرتها تدخلان في التعرّج مع العمق (عند العمق الافتراضي 46 يبقى الشكل كما هو)
              const deeper = (right ? -1 : 1) * (rx - DEFAULT_TIMELINE.roadDepth);
              const left = (right ? cx - 28 : 6) + deeper;
              const cw = w / 2 + 22;
              const live = !!it && selected === today && nowMin >= p.s && nowMin < p.e;
              const off = it?.status === "no_show";
              const past = selected < today || (selected === today && nowMin >= p.e);
              const key = it && it.source !== "appointment" ? it.type : "appointment";
              const colors = capsuleColors(key, tl.roadColors, typeColors, it ? TYPE_META[it.type].hex : undefined);
              // الرسم عند طرف الكبسولة البعيد عن الدائرة
              const size = it ? 80 : 40;
              const artX = it ? (right ? cw - 68 : -12) : right ? cw - 46 : 6;
              const outer = it ? 64 : 50;
              const padL = right ? 52 : outer;
              const padR = right ? outer : 52;
              return (
                <Station
                  key={it ? it.key : `gap-${p.s}`}
                  top={20 + ry + 2 * ry * i}
                  can={rw && !!it && it.source === "appointment" && it.status !== "done"}
                  onLock={onLock}
                  onPress={() => (it ? onOpenItem(it) : useQuickAdd.getState().show(selected))}
                  onDrag={(dx) => setDragRx(dx === null || Math.abs(dx) < 12 ? null : depthFor(right, dx))}
                  onDrop={(dx, dy, x, y) => it && drop(p as Stop & { it: AgendaItem }, right, dx, dy, x, y)}
                >
                  {(press, dy) => (
                    <>
                      <RNPressable {...press} style={{ position: "absolute", top: 14, height: 56, ...at(left, cw), opacity: off ? 0.4 : past && !live ? 0.65 : 1 }}>
                        {/* الرسم داخل الكبسولة: يتمادى حتى حوافها ويُقصّ عندها ولا يظهر على الخلفية */}
                        <View style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0, borderRadius: 28, overflow: "hidden", ...(it ? null : { borderWidth: 2, borderStyle: "dashed", borderColor: ROAD, backgroundColor: Clr.surface }) }}>
                          {it ? <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", top: 0, bottom: 0, start: 0, end: 0 }} /> : null}
                          <View style={{ position: "absolute", top: it ? -12 : 6, start: rtl ? cw - artX - size : artX, width: size, height: size, transform: [{ rotate: right ? "-18deg" : "18deg" }] }}>
                            {it ? artFor(it, size) : <Image source={ART.gap} style={{ width: size, height: size, tintColor: ROAD }} />}
                          </View>
                        </View>
                        <View style={{ position: "absolute", top: 0, bottom: 0, start: rtl ? padR : padL, end: rtl ? padL : padR, justifyContent: "center" }}>
                          <Text w="bold" className="text-sm" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: it ? "#FFFFFF" : DEEP, textAlign: "center" }}>{it ? it.title : `فراغ ${dur(p.e - p.s)}`}</Text>
                          <Text className="text-[11px]" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: it ? "#FFFFFF" : DEEP, textAlign: "center" }}>{it ? it.subtitle || `حتى ${hhmm(p.e % 1440)}` : "اضغط لإضافة موعد"}</Text>
                        </View>
                      </RNPressable>
                      <RNPressable {...press} style={{ position: "absolute", top: 19, height: 46, borderRadius: 23, ...at(cx - 23 + deeper, 46), alignItems: "center", justifyContent: "center", backgroundColor: live ? DEEP : Clr.surface, borderWidth: live ? 3 : 0, borderColor: Clr.surface }}>
                        <Text w="bold" className="text-[12px]" style={{ color: live ? "#FFFFFF" : DEEP }}>{it ? hhmm(dy ? shifted(p, dy) : p.s) : "+"}</Text>
                      </RNPressable>
                    </>
                  )}
                </Station>
              );
            })}
          </>
        ) : null}
      </View>
      <Sheet visible={prefsOpen} onClose={() => setPrefsOpen(false)} title="ضبط الجدول">
        <TimelinePrefsPanel />
      </Sheet>
    </View>
  );
}
