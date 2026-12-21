import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import { MEMORY_ROUNDS, MEMORY_START, makeMemorySequence } from "@/lib/alarmChallenge";

/** تذكّر ترتيب المربعات التي أضاءت ثم أعده (3 جولات بطول 3 ثم 4 ثم 5). الخطأ يعيد من الجولة الأولى */
export function MemoryChallenge({ onSolved }: { onSolved: () => void }) {
  const [round, setRound] = useState(0);
  const [seq, setSeq] = useState(() => makeMemorySequence(MEMORY_START));
  const [phase, setPhase] = useState<"show" | "input">("show");
  const [step, setStep] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [wrong, setWrong] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  useEffect(() => {
    setPhase("show");
    setStep(0);
    seq.forEach((cell, i) => {
      later(() => setLit(cell), 700 + i * 750);
      later(() => setLit(null), 700 + i * 750 + 500);
    });
    later(() => setPhase("input"), 700 + seq.length * 750);
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [seq]);

  const press = (i: number) => {
    if (phase !== "input") return;
    setWrong(false);
    setLit(i);
    later(() => setLit(null), 160);
    if (seq[step] === i) {
      if (step + 1 < seq.length) {
        setStep(step + 1);
      } else if (round + 1 >= MEMORY_ROUNDS) {
        onSolved();
      } else {
        setRound(round + 1);
        setSeq(makeMemorySequence(MEMORY_START + round + 1));
      }
    } else {
      setWrong(true);
      setRound(0);
      setSeq(makeMemorySequence(MEMORY_START));
    }
  };

  return (
    <View className="items-center">
      <Text className="text-red-100 text-sm mb-1">
        الجولة {round + 1} من {MEMORY_ROUNDS}
        {wrong ? " • خطأ، بدأنا من جديد" : ""}
      </Text>
      <Text w="semi" className="text-white text-lg mb-4">
        {phase === "show" ? "راقب الترتيب…" : "دورك: أعد الترتيب"}
      </Text>
      <View style={{ width: 270, flexDirection: "row", flexWrap: "wrap", gap: 10, direction: "ltr" }}>
        {Array.from({ length: 9 }, (_, i) => (
          <Pressable
            key={i}
            onPress={() => press(i)}
            style={{
              width: 83,
              height: 83,
              borderRadius: 20,
              backgroundColor: lit === i ? Clr.white : "rgba(255,255,255,0.22)",
            }}
          />
        ))}
      </View>
    </View>
  );
}
