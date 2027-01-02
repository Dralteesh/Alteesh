import { Alert, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { conflictCurrent, resolveConflict } from "@/lib/sync/cloudSync";
import { useVisibleConflicts } from "@/hooks/schedule/useVisibleConflicts";
import { stable } from "@/lib/sync/syncMerge";
import { fieldLabel, valueText, type SyncConflict } from "@/lib/sync/syncConflictLog";
import { toast } from "@/store/ui/useToast";

/** حذف مقابل تعديل: السجل كله لا حقل بعينه */
function DeleteRow({ c }: { c: SyncConflict }) {
  const cur = conflictCurrent(c);
  const byThem = c.kind === "deleted-by-them";
  const act = () => {
    const go = () => {
      if (!resolveConflict(c, true)) toast("السجل لم يعد موجودًا.", "warn");
      else toast(byThem ? "حُذف السجل وسيُرفع الحذف في المزامنة التالية." : "استُرجع السجل وسيُرفع في المزامنة التالية.", "success");
    };
    if (!byThem) return go();
    Alert.alert("حذف السجل؟", `${c.label}\nسيُحذف من هذا الهاتف نهائيًا.`, [
      { text: "إلغاء", style: "cancel" },
      { text: "احذف", style: "destructive", onPress: go },
    ]);
  };
  return (
    <Card className="mb-3">
      <Text w="semi">{c.label}</Text>
      <Text className="text-muted text-sm mb-2">{byThem ? "حذفه الجهاز الآخر" : "حذفته هنا"}</Text>
      <Text className="text-sm">
        {byThem ? "عدّلت هذا السجل هنا بعد أن حذفه الجهاز الآخر، فبقي عندك وسيعود إليه." : "عدّل الجهاز الآخر هذا السجل بعد أن حذفته هنا، فسيُرفع الحذف وتُفقد تعديلاته."}
      </Text>
      {byThem && !cur.exists ? <Text className="text-danger text-sm mt-1">السجل محذوف محليًا.</Text> : null}
      {!byThem && cur.exists ? <Text className="text-sm mt-1" style={{ color: "#B45309" }}>السجل موجود عندك الآن (أُعيد بعد التعارض).</Text> : null}
      <View className="flex-row gap-2 mt-3">
        <View className="flex-1">
          <Button label={byThem ? "أبقِ السجل" : "أبقِ الحذف"} variant="outline" small onPress={() => resolveConflict(c, false)} />
        </View>
        <View className="flex-1">
          <Button label={byThem ? "احذفه" : "استرجعه"} small disabled={byThem ? !cur.exists : cur.exists} onPress={act} />
        </View>
      </View>
    </Card>
  );
}

function Row({ c }: { c: SyncConflict }) {
  if (c.kind) return <DeleteRow c={c} />;
  const cur = conflictCurrent(c);
  const stale = cur.exists && stable(cur.value) !== stable(c.mine);
  const useTheirs = () => {
    const go = () => {
      if (!resolveConflict(c, true)) toast("السجل لم يعد موجودًا.", "warn");
      else toast("طُبّقت القيمة الأخرى وستُرفع في المزامنة التالية.", "success");
    };
    if (!stale) return go();
    Alert.alert("تغيّرت القيمة منذ ذلك الوقت", `القيمة الحالية عندك: ${valueText(cur.value)}\nهل تستبدلها بقيمة الجهاز الآخر؟`, [
      { text: "إلغاء", style: "cancel" },
      { text: "استبدل", style: "destructive", onPress: go },
    ]);
  };
  return (
    <Card className="mb-3">
      <Text w="semi">{c.label}</Text>
      <Text className="text-muted text-sm mb-2">الحقل: {fieldLabel(c.field)}</Text>
      <Text className="text-sm">قيمتك (المحفوظة): {valueText(c.mine)}</Text>
      <Text className="text-sm">قيمة الجهاز الآخر: {valueText(c.theirs)}</Text>
      {!cur.exists ? <Text className="text-danger text-sm mt-1">السجل محذوف محليًا.</Text> : null}
      {stale ? <Text className="text-sm mt-1" style={{ color: "#B45309" }}>تغيّرت قيمتك بعد التعارض: الآن {valueText(cur.value)}</Text> : null}
      <View className="flex-row gap-2 mt-3">
        <View className="flex-1">
          <Button label="أبقِ قيمتي" variant="outline" small onPress={() => resolveConflict(c, false)} />
        </View>
        <View className="flex-1">
          <Button label="استعمل الأخرى" small disabled={!cur.exists} onPress={useTheirs} />
        </View>
      </View>
    </Card>
  );
}

export default function SyncConflictsScreen() {
  const list = useVisibleConflicts();
  return (
    <Screen title="تعارضات المزامنة" subtitle="حقول عُدّلت على جهازين، أو سجلات حُذفت على جهاز وعُدّلت على آخر" back>
      {list.length === 0 ? (
        <Card>
          <Text className="text-muted">لا تعارضات.</Text>
        </Card>
      ) : (
        list.map((c) => <Row key={c.key} c={c} />)
      )}
      <Text className="text-xs text-muted mt-2">تُحفظ آخر 100 تعارض أو 30 يومًا، على هذا الهاتف فقط ومشفّرة، ولا تدخل النسخ الاحتياطي.</Text>
    </Screen>
  );
}
