import { useEffect, useRef } from "react";
import { Alert } from "react-native";
import { useApptDraft } from "@/store/clinic/useApptDraft";
import type { ApptDraft } from "@/store/clinic/useApptDraft";

type Snapshot = Omit<ApptDraft, "savedAt">;

/**
 * مسودة الحجز: تُحفظ أثناء الكتابة (موعد جديد فقط) وتُعرض للاستعادة عند فتح نموذج فارغ.
 * plain = نموذج فارغ تمامًا (لا موعد قائم ولا معاملات تعبئة).
 */
export function useApptDraftSync({ existing, plain, snapshot, onRestore }: { existing: boolean; plain: boolean; snapshot: Snapshot; onRestore: (d: ApptDraft) => void }) {
  const draft = useApptDraft((s) => s.draft);
  const setDraft = useApptDraft((s) => s.setDraft);
  const clearDraft = useApptDraft((s) => s.clearDraft);
  const draftReady = useRef(false);
  const { patientId, date, startTime, duration, procedure, notes, status, teeth, linked, extra, planChoice, costs } = snapshot;

  useEffect(() => {
    const fresh = draft && Date.now() - draft.savedAt < 36 * 3600 * 1000;
    if (!plain || !fresh || !draft) {
      draftReady.current = true;
      return;
    }
    Alert.alert("مسودة حجز غير محفوظة", "هل تريد استعادة آخر حجز لم تكمله؟", [
      { text: "تجاهل", style: "destructive", onPress: () => { clearDraft(); draftReady.current = true; } },
      {
        text: "استعادة",
        onPress: () => {
          onRestore(draft);
          draftReady.current = true;
        },
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (existing || !draftReady.current) return;
    if (!patientId && !teeth.length && !notes.trim() && !linked.length) return;
    const t = setTimeout(() => setDraft({ savedAt: Date.now(), patientId, date, startTime, duration, procedure, notes, status, teeth, linked, extra, planChoice, costs }), 600);
    return () => clearTimeout(t);
  }, [existing, patientId, date, startTime, duration, procedure, notes, status, teeth, linked, extra, planChoice, costs, setDraft]);
}
