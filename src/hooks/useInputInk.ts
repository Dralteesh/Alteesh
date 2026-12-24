import { useIsDark } from "@/hooks/useIsDark";
import { inkHex } from "@/lib/textInk";
import { useSettings } from "@/store/useSettings";

/** لون ووزن الخط داخل حقول الإدخال في العيادة */
export function useInputInk() {
  const dark = useIsDark();
  const ink = useSettings((s) => s.textInk);
  const logo = useSettings((s) => s.textInkLogo);
  const bold = useSettings((s) => !!s.boldText);
  return { inkColor: dark ? null : inkHex(ink, logo), bold };
}
