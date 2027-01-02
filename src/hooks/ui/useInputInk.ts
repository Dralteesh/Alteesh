import { useIsDark } from "@/hooks/ui/useIsDark";
import { inkHex } from "@/lib/theme/textInk";
import { useSettings } from "@/store/settings/useSettings";

/** لون ووزن الخط داخل حقول الإدخال في العيادة */
export function useInputInk() {
  const dark = useIsDark();
  const ink = useSettings((s) => s.textInk);
  const logo = useSettings((s) => s.textInkLogo);
  const bold = useSettings((s) => !!s.boldText);
  return { inkColor: dark ? null : inkHex(ink, logo), bold };
}
