import { MicButton, useDictate } from "@/components/ui/DictateField";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useState } from "react";
import { TextInput, View } from "react-native";
import Svg, { Defs, G, LinearGradient, Path, Stop } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { ProcedureBadge } from "@/components/clinic/tools/ProcedureIcon";
import { Chip } from "@/components/ui/Chip";
import { Card } from "@/components/ui/Card";
import { BBtn } from "@/components/bento/kit";
import { B, BS } from "@/design/bento";
import { Text } from "@/components/ui/Text";
import { TOOTH_MARKS, TOOTH_STATUS } from "@/constants/clinic";
import { fmtDateShort } from "@/lib/common/dates";
import { toothName } from "@/lib/dental/odontogram";
import { eruptRange, isPermanentCode, isPrimaryCode, isShed, predecessorOf, rangeText, shedRange, successorOf } from "@/lib/dental/eruption";
import { placedShape } from "@/lib/dental/toothmap";
import type { ClinicSession, Patient, ToothMark, ToothStatus } from "@/types";

type Props = {
  patient: Patient;
  tooth: string;
  /** جلسات هذا المريض (كلها) — يُصفّى منها ما يخص السن */
  sessions: ClinicSession[];
  onSetStatus: (status: ToothStatus | null) => void;
  /** تبديل علامة رسم على السن */
  onToggleMark: (mark: ToothMark) => void;
  onSaveNote: (note: string) => void;
  onAddSession: () => void;
  /** د7: تسجيل سقوط السنّ اللبني/بزوغ الدائم أو التراجع عنهما. غيابه يُخفي أزرار التسجيل فقط */
  onEruption?: (action: "shed" | "undoShed" | "erupted" | "undoErupted") => void;
  /** قراءة فقط (المساعد): تُخفى أدوات تغيير الحالة والعلامات وإضافة علاج وتعديل الملاحظة */
  readOnly?: boolean;
};

/** رسم السن المحدّد بشكله الحقيقي ولون حالته */
function ToothArt({ code, status }: { code: string; status?: ToothStatus }) {
  const sh = placedShape(code, Number(code[0]) >= 5 ? "primary" : "permanent");
  if (!sh) return <Ionicons name="medical" size={48} color={B.ink} />;
  const pad = 14;
  const size = Math.max(sh.w, sh.h) + pad * 2;
  const gone = status === "missing" || status === "extraction";
  const fill = status ? TOOTH_STATUS[status].hex : "url(#toothGrad)";
  return (
    <Svg width={104} height={104} viewBox={`${sh.cx - size / 2} ${sh.cy - size / 2} ${size} ${size}`}>
      <Defs>
        <LinearGradient id="toothGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={Clr.white} />
          <Stop offset="1" stopColor="#E6DFCB" />
        </LinearGradient>
      </Defs>
      <G transform={`matrix(${sh.m.join(",")})`}>
        {gone ? null : <Path d={sh.type.shadow} fill="#1E3A4F" fillOpacity={0.12} />}
        <Path d={sh.type.outline} fill={fill} fillOpacity={gone ? 0.35 : 1} stroke="#7B8794" strokeWidth={2} strokeLinejoin="round" strokeDasharray={gone ? "8,5" : undefined} />
        {sh.type.lines.map((ld, i) => (
          <Path key={i} d={ld} fill="none" stroke={status ? Clr.white : "#7B8794"} strokeOpacity={0.85} strokeWidth={1.4} strokeLinecap="round" />
        ))}
      </G>
    </Svg>
  );
}

/** لوح تفاصيل السن: حالته، سجل علاجاته، وملاحظته السريرية */
export function ToothPanel({ patient, tooth, sessions, onSetStatus, onToggleMark, onSaveNote, onAddSession, onEruption, readOnly }: Props) {
  const status = patient.teeth[tooth];
  const meta = status ? TOOTH_STATUS[status] : null;
  const shed = isShed(patient, tooth);
  const eruptRec = patient.eruption?.[tooth];
  const history = sessions.filter((x) => x.tooth === tooth); // مرتّبة مسبقًا: الأحدث أولًا
  const last = history[0];
  const savedNote = patient.toothNotes?.[tooth] ?? "";

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(savedNote);
  const dict = useDictate(draft, setDraft);

  // عند تغيير السن المحدّد: أغلق المحرّر وحمّل ملاحظة السن الجديد
  useEffect(() => {
    setEditing(false);
    setDraft(patient.toothNotes?.[tooth] ?? "");
  }, [tooth]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveNote = () => {
    onSaveNote(draft.trim());
    setEditing(false);
  };

  return (
    <View>
      {/* بطاقة السن */}
      <Card className="mt-3">
        <View className="flex-row items-center gap-4">
          <View style={{ width: 112, height: 112, borderRadius: 24, backgroundColor: B.page, alignItems: "center", justifyContent: "center" }}>
            <ToothArt code={tooth} status={status} />
          </View>
          <View className="flex-1">
            <Text w="bold" style={{ fontSize: 20, color: B.ink }}>
              السن {tooth}
            </Text>
            <Text className="text-xs text-muted" numberOfLines={2}>
              {toothName(tooth)}
            </Text>
            <View className="mt-2 rounded-2xl p-3" style={{ backgroundColor: B.page }}>
              <Text className="text-xs text-muted">الحالة</Text>
              <Text w="bold" style={{ color: shed ? Clr.mute : meta ? meta.hex : Clr.good }}>
                {shed ? "سقط (سنّ لبني)" : meta ? meta.label : "سليم"}
              </Text>
              <View style={{ height: 1, backgroundColor: B.line2, marginVertical: 6 }} />
              <Text className="text-xs text-muted">آخر علاج</Text>
              <Text w="semi" className="text-sm">
                {last ? `${last.procedure} • ${fmtDateShort(last.date)}` : "لا علاج مسجّل"}
              </Text>
            </View>
          </View>
        </View>
      </Card>

      {/* د7: سقوط الأسنان اللبنية وبزوغ الدائمة */}
      {isPrimaryCode(tooth) || isPermanentCode(tooth) ? (
        <View className="mt-3 rounded-2xl p-3" style={{ backgroundColor: B.light, borderRadius: BS.r.tile }}>
          <Text w="bold" className="mb-1" style={{ color: B.ink }}>
            بزوغ الأسنان
          </Text>
          {isPrimaryCode(tooth) ? (
            <>
              <Text className="text-sm" style={{ color: Clr.soft }}>
                {shed ? `سقط في ${fmtDateShort(patient.eruption![tooth].on)}. يظهر فارغًا في مخطط اللبنية، ويُنتظر بزوغ السنّ ${successorOf(tooth)}.` : `يسقط عادةً في عمر ${rangeText(shedRange(tooth)!)} (متوسط تقريبي).`}
              </Text>
              {onEruption && !readOnly ? (
                <BBtn label={shed ? "تراجع: لم يسقط" : "سقط هذا السنّ"} variant={shed ? "outline" : "primary"} flex={false} onPress={() => onEruption(shed ? "undoShed" : "shed")} style={{ alignSelf: "flex-start", marginTop: 8 }} />
              ) : null}
            </>
          ) : (
            <>
              <Text className="text-sm" style={{ color: Clr.soft }}>
                {eruptRec?.kind === "erupted" ? `بزغ في ${fmtDateShort(eruptRec.on)}.` : `يبزغ عادةً في عمر ${rangeText(eruptRange(tooth)!)} (متوسط تقريبي).`}
                {predecessorOf(tooth) ? ` يخلف السنّ اللبني ${predecessorOf(tooth)}.` : " لا سنّ لبني قبله."}
              </Text>
              {onEruption && !readOnly ? (
                <BBtn label={eruptRec?.kind === "erupted" ? "تراجع: لم يبزغ" : "بزغ هذا السنّ"} variant={eruptRec?.kind === "erupted" ? "outline" : "primary"} flex={false} onPress={() => onEruption(eruptRec?.kind === "erupted" ? "undoErupted" : "erupted")} style={{ alignSelf: "flex-start", marginTop: 8 }} />
              ) : null}
            </>
          )}
        </View>
      ) : null}

      {!readOnly ? <>
      {/* تغيير الحالة */}
      <Text w="bold" className="mt-4 mb-2" style={{ color: B.ink }}>
        حالة السن
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <Chip label="سليم" selected={!status} color={Clr.mute} onPress={() => onSetStatus(null)} />
        {(Object.keys(TOOTH_STATUS) as ToothStatus[]).map((s) => (
          <Chip key={s} label={TOOTH_STATUS[s].label} selected={status === s} color={TOOTH_STATUS[s].hex} onPress={() => onSetStatus(s)} />
        ))}
      </View>

      {/* علامات الرسم */}
      <Text w="bold" className="mt-5 mb-2" style={{ color: B.ink }}>
        علامات على السن
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {(Object.keys(TOOTH_MARKS) as ToothMark[]).map((m) => (
          <Chip key={m} label={TOOTH_MARKS[m].label} selected={!!patient.toothMarks?.[tooth]?.includes(m)} color={TOOTH_MARKS[m].hex} onPress={() => onToggleMark(m)} />
        ))}
      </View>
      </> : null}

      {/* سجل العلاج */}
      <Text w="bold" className="mt-5 mb-2" style={{ color: B.ink }}>
        سجل العلاج
      </Text>
      {history.length === 0 ? (
        <View className="rounded-2xl px-4 py-5 items-center" style={{ backgroundColor: B.light, borderRadius: BS.r.tile }}>
          <Ionicons name="time-outline" size={26} color={B.ink} />
          <Text className="text-sm text-muted mt-1">لا جلسات مسجّلة على هذا السن</Text>
        </View>
      ) : (
        history.map((h, i) => (
          <View key={h.id} className="flex-row items-stretch mb-2">
            {/* خط زمني */}
            <View style={{ width: 18, alignItems: "center" }}>
              <View style={{ width: 2, flex: 1, backgroundColor: i === 0 ? "transparent" : B.line2 }} />
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: B.ink }} />
              <View style={{ width: 2, flex: 1, backgroundColor: i === history.length - 1 ? "transparent" : B.line2 }} />
            </View>
            <View className="flex-1 flex-row items-center gap-3 px-3 py-2.5 ms-2" style={{ backgroundColor: B.light, borderRadius: BS.r.tile }}>
              <View className="w-11 h-11 rounded-2xl items-center justify-center" style={{ backgroundColor: B.page }}>
                <ProcedureBadge name={h.procedure} size={30} color={B.ink} />
              </View>
              <View className="flex-1">
                <Text w="bold">{h.procedure}</Text>
                <Text className="text-xs text-muted">{fmtDateShort(h.date)}</Text>
                {h.notes ? (
                  <Text className="text-xs text-muted" numberOfLines={2}>
                    {h.notes}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        ))
      )}

      {!readOnly ? <BBtn label="إضافة علاج لهذا السن" icon="add" big flex={false} onPress={onAddSession} style={{ marginTop: 8 }} /> : null}

      {/* الملاحظة */}
      <View className="flex-row items-center justify-between mt-5 mb-2">
        <View className="flex-row items-center gap-2">
          <Ionicons name="document-text-outline" size={20} color={B.ink} />
          <Text w="bold" style={{ color: B.ink }}>
            ملاحظات
          </Text>
        </View>
        {!editing && !readOnly ? (
          <Pressable style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }} onPress={() => setEditing(true)} accessibilityLabel="تعديل الملاحظة">
            <Ionicons name={savedNote ? "pencil" : "add-circle-outline"} size={20} color={B.ink} />
          </Pressable>
        ) : null}
      </View>
      {editing ? (
        <View className="rounded-2xl p-3" style={{ backgroundColor: B.light, borderRadius: BS.r.tile }}>
          <View>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              multiline
              autoFocus
              placeholder="اكتب ملاحظة سريرية عن هذا السن"
              placeholderTextColor={Clr.faint}
              style={{ minHeight: 72, textAlignVertical: "top", textAlign: "right", fontFamily: "Cairo_400Regular", color: Clr.ink }}
            />
            {dict.available ? <MicButton on={dict.on} onPress={dict.toggle} top={0} /> : null}
          </View>
          <View className="flex-row gap-2 mt-2">
            <BBtn label="حفظ" onPress={saveNote} />
            <BBtn
              label="إلغاء"
              variant="outline"
              onPress={() => {
                setDraft(savedNote);
                setEditing(false);
              }}
            />
          </View>
        </View>
      ) : (
        <View className="rounded-2xl px-4 py-3" style={{ backgroundColor: B.light, borderRadius: BS.r.tile }}>
          <Text className={savedNote ? "text-sm" : "text-sm text-muted"}>{savedNote || "لا ملاحظات على هذا السن"}</Text>
        </View>
      )}
    </View>
  );
}
