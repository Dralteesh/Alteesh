import { Clr } from "@/design/ui";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { normalizeDigits, randomPhrase } from "@/lib/alarmChallenge";

/** اكتب الجملة المعروضة كما هي */
export function PhraseChallenge({ onSolved }: { onSolved: () => void }) {
  const [phrase] = useState(randomPhrase);
  const [text, setText] = useState("");
  const clean = (s: string) => normalizeDigits(s).replace(/\s+/g, " ").trim();

  return (
    <View className="w-full items-center px-2">
      <Text className="text-red-100 mb-2">اكتب الجملة التالية بالضبط</Text>
      <Text w="bold" className="text-white text-2xl text-center leading-[40px] mb-4">
        {phrase}
      </Text>
      <TextInput
        value={text}
        onChangeText={(v) => {
          setText(v);
          if (clean(v) === clean(phrase)) onSolved();
        }}
        autoFocus
        autoCorrect={false}
        placeholder="اكتب هنا"
        placeholderTextColor="rgba(255,255,255,0.55)"
        style={{
          width: "100%",
          borderRadius: 18,
          paddingHorizontal: 16,
          paddingVertical: 12,
          fontSize: 20,
          color: Clr.white,
          textAlign: "right",
          backgroundColor: "rgba(255,255,255,0.22)",
          fontFamily: "Cairo_600SemiBold",
        }}
      />
    </View>
  );
}
