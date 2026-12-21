import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MATH_ROUNDS, makeMathProblem } from "@/lib/alarmChallenge";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✓"];

/** مسائل حسابية متتالية بلوحة أرقام مخصّصة (لا لوحة مفاتيح النظام) */
export function MathChallenge({ onSolved }: { onSolved: () => void }) {
  const [problem, setProblem] = useState(makeMathProblem);
  const [input, setInput] = useState("");
  const [round, setRound] = useState(0);
  const [wrong, setWrong] = useState(false);

  const submit = () => {
    if (!input) return;
    if (Number(input) === problem.answer) {
      if (round + 1 >= MATH_ROUNDS) {
        onSolved();
        return;
      }
      setRound(round + 1);
    } else {
      setWrong(true);
      setRound(0); // خطأ = ابدأ من جديد
    }
    setProblem(makeMathProblem());
    setInput("");
  };

  const press = (k: string) => {
    setWrong(false);
    if (k === "⌫") setInput((v) => v.slice(0, -1));
    else if (k === "✓") submit();
    else setInput((v) => (v.length < 5 ? v + k : v));
  };

  return (
    <View className="w-full items-center">
      <Text className="text-red-100 text-sm mb-1">
        المسألة {round + 1} من {MATH_ROUNDS}
        {wrong ? " • إجابة خاطئة، بدأنا من جديد" : ""}
      </Text>
      <Text w="bold" className="text-white text-5xl leading-[64px]" style={{ writingDirection: "ltr" }}>
        {problem.text}
      </Text>
      <View className="rounded-2xl px-8 py-2 my-3 min-w-[160px] items-center" style={{ backgroundColor: "rgba(255,255,255,0.22)" }}>
        <Text w="bold" className="text-white text-4xl leading-[52px]" style={{ fontVariant: ["tabular-nums"] }}>
          {input || "؟"}
        </Text>
      </View>
      <View className="flex-row flex-wrap justify-center" style={{ width: 270, gap: 10, direction: "ltr" }}>
        {KEYS.map((k) => (
          <Pressable
            key={k}
            onPress={() => press(k)}
            style={{
              width: 80,
              height: 52,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: k === "✓" ? Clr.white : "rgba(255,255,255,0.2)",
            }}
          >
            <Text w="bold" style={{ fontSize: 24, color: k === "✓" ? "#C2410C" : Clr.white }}>
              {k}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
