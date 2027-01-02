import { useState } from "react";
import { Platform, Share, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { SectionHeader } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import {
  PROBLEM_KINDS,
  PROBLEM_KIND_LABEL,
  PROBLEM_MAX_LEN,
  buildProblemReport,
  canSendProblem,
  type ProblemKind,
} from "@/lib/guide/problemReport";
import { toast } from "@/store/ui/useToast";

function appVersion(): string | undefined {
  try {
    return require("expo-constants").default?.expoConfig?.version as string | undefined;
  } catch {
    return undefined;
  }
}

/** شاشة «أبلغ عن مشكلة»: تبني نصًا قصيرًا يرسله الطبيب بنفسه. لا إرسال تلقائي ولا بيانات مرضى. */
export default function ReportProblemScreen() {
  const [kind, setKind] = useState<ProblemKind>("bug");
  const [text, setText] = useState("");

  const report = () =>
    buildProblemReport({
      kind,
      text,
      appVersion: appVersion(),
      platform: Platform.OS,
      osVersion: String(Platform.Version ?? ""),
      at: new Date().toISOString(),
    });

  const send = async () => {
    if (!canSendProblem(text)) return toast("اكتب وصفًا قصيرًا للمشكلة أولًا.", "warn");
    const msg = report();
    try {
      await Share.share({ message: msg });
    } catch {
      try {
        await require("expo-clipboard").setStringAsync(msg);
        toast("تم نسخ البلاغ؛ الصقه في واتساب أو الإيميل.", "success");
      } catch {
        toast("تعذّر فتح المشاركة والنسخ.", "warn");
      }
    }
  };

  const copy = async () => {
    if (!canSendProblem(text)) return toast("اكتب وصفًا قصيرًا للمشكلة أولًا.", "warn");
    try {
      await require("expo-clipboard").setStringAsync(report());
      toast("تم نسخ البلاغ.", "success");
    } catch {
      toast("تعذّر النسخ.", "warn");
    }
  };

  return (
    <Screen title="أبلغ عن مشكلة" subtitle="أرسلها بنفسك، لا يُرسل شيء تلقائيًا" back>
      <SectionHeader title="ما نوع المشكلة؟" />
      <View className="flex-row flex-wrap gap-2">
        {PROBLEM_KINDS.map((k) => (
          <Chip key={k} label={PROBLEM_KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(k)} />
        ))}
      </View>
      <View className="h-3" />
      <Field
        label="اشرح ما حدث"
        hint="أين كنت؟ ماذا ضغطت؟ ماذا ظهر؟ لا تكتب أسماء مرضى."
        value={text}
        onChangeText={setText}
        multiline
        maxLength={PROBLEM_MAX_LEN}
        style={{ minHeight: 120, textAlignVertical: "top" }}
      />
      <Card className="mb-3">
        <Text className="text-xs text-slate-500">
          يُضاف تلقائيًا إلى النص: رقم الإصدار ونوع الجهاز والوقت فقط. لا بيانات مرضى ولا مال، وأنت تختار أين تُرسله.
        </Text>
      </Card>
      <Button label="إرسال (واتساب/إيميل...)" icon="share-outline" onPress={send} />
      <View className="h-2" />
      <Button label="نسخ النص" variant="outline" icon="copy-outline" onPress={copy} />
    </Screen>
  );
}
