import { View } from "react-native";
import { BAlert, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { fmtDateShort } from "@/lib/common/dates";
import { DELAY_MONTHS, eruptionStatus } from "@/lib/dental/eruption";
import type { Patient } from "@/types";

type Props = { patient: Patient; today: string; onPick: (tooth: string) => void };

const list = (codes: string[]) => codes.join("، ");

/**
 * د7: ملخص بزوغ الأسنان لمريض بمخطط لبني/مختلط: ما سقط وما بزغ، وتنبيه توجيهي لما تأخر بديله،
 * وما تقع أعماره في نافذته المعتادة. عرض فقط؛ التسجيل من لوحة السن (سقط/بزغ).
 */
export function EruptionCard({ patient, today, onPick }: Props) {
  const st = eruptionStatus(patient, today);
  const lines: string[] = [];
  if (st.shed.length) lines.push(`سقطت: ${list(st.shed.map((s) => `${s.code} (${fmtDateShort(s.on)})`))}`);
  if (st.erupted.length) lines.push(`بزغت: ${list(st.erupted.map((s) => `${s.code} (${fmtDateShort(s.on)})`))}`);
  const waiting = st.shed.filter((s) => !s.successorErupted && s.months < DELAY_MONTHS);
  if (waiting.length) lines.push(`ينتظر بزوغ بديلها: ${list(waiting.map((s) => s.successor))}`);
  if (st.sheddingNow.length) lines.push(`قد تسقط الآن بحسب العمر: ${list(st.sheddingNow)}`);
  if (st.eruptingNow.length) lines.push(`قد تبزغ الآن بحسب العمر: ${list(st.eruptingNow)}`);
  const warn = st.delayed.length ? `تأخر بزوغ ${list(st.delayed.map((d) => d.successor))} أكثر من ${DELAY_MONTHS} أشهر بعد سقوط ${list(st.delayed.map((d) => d.code))}: يُنظر في فحص أو أشعة (الأعمار متوسطات وتختلف من طفل لآخر).` : "";
  const hint = "سجّل السقوط والبزوغ من لوحة السن: اضغط السنّ في المخطط ← «بزوغ الأسنان».";

  return (
      <View style={{ marginTop: 8, gap: 8 }}>
        <BTile tone="blue">
          <BTileHead tone="blue" icon="tooth" label="بزوغ الأسنان" />
          {lines.length ? lines.map((l) => <BSub key={l} tone="blue" numberOfLines={3}>{l}</BSub>) : <BSub tone="blue" numberOfLines={3}>لا شيء مسجّل بعد. {hint}</BSub>}
        </BTile>
        {warn ? <BAlert tone="warn" text={warn} onPress={() => onPick(st.delayed[0].successor)} /> : null}
      </View>
    );
}
