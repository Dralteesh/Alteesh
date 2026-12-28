import { useRouter } from "expo-router";
import { Pressable } from "@/components/ui/Press";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import type { CanFn } from "./types";

type Props = {
  patientId: string;
  visible: boolean;
  onClose: () => void;
  hasOrtho: boolean;
  hasPerio: boolean;
  hasLab: boolean;
  can: CanFn;
};

/** إضافة ملف تقويم أو لثة أو مخبر للمريض (ما لا يملكه بعد وبحسب الصلاحية) */
export function AddFileSheet({ patientId, visible, onClose, hasOrtho, hasPerio, hasLab, can }: Props) {
  const router = useRouter();
  return (
    <Sheet visible={visible} onClose={onClose} title="إضافة ملف للمريض">
      {[
        { l: "ملف تقويم", d: "فحص وخطة وسجل زيارات", h: "/clinic/ortho", show: !hasOrtho && can("clinic_ortho_cases", true) },
        { l: "قياسات لثة", d: "عمق الجيوب والنزف", h: "/clinic/perio", show: !hasPerio && can("clinic_perio_charts", true) },
        { l: "طلب مخبر / تعويضات", d: "ثابتة، متحركة، فوق الزرع", h: "/clinic/lab", show: !hasLab },
      ]
        .filter((x) => x.show)
        .map((x) => (
          <Pressable
            key={x.h}
            className="py-3.5 border-b border-line"
            onPress={() => {
              onClose();
              router.push({ pathname: x.h as never, params: { patientId } });
            }}
          >
            <Text w="semi">{x.l}</Text>
            <Text className="text-xs text-muted">{x.d}</Text>
          </Pressable>
        ))}
    </Sheet>
  );
}
