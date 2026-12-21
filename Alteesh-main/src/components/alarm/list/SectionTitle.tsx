import { Text } from "@/components/ui/Text";
import { INK } from "./theme";

export const SectionTitle = ({ text }: { text: string }) => (
  <Text w="bold" style={{ fontSize: 15, color: INK }}>
    {text}
  </Text>
);