import { memo, useEffect, useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { Text } from "@/components/ui/Text";
import { readPhotoUri } from "@/lib/patients/patientPhotos";
import { photoKindLabel, type PatientPhoto } from "@/lib/patients/photoModel";

type Props = {
  photo: PatientPhoto;
  size: number;
  onPress?: () => void;
  /** المصغّرة الكاملة (full) بدل مصغّرة المعرض: تُستعمل في المقارنة */
  which?: "thumb" | "full";
  showKind?: boolean;
  selected?: boolean;
};

/** مصغّرة صورة مشفّرة: تُفك من الملف عند الظهور وتُخزَّن مؤقتًا في الذاكرة فقط */
export const PhotoThumb = memo(function PhotoThumb({ photo, size, onPress, which = "thumb", showKind = true, selected }: Props) {
  const [uri, setUri] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    setUri(undefined);
    readPhotoUri(photo.id, which).then((u) => alive && setUri(u));
    return () => {
      alive = false;
    };
  }, [photo.id, which]);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="imagebutton"
      accessibilityLabel={`${photoKindLabel(photo.kind)} ${photo.takenAt}`}
      style={{ width: size, height: size, borderRadius: 12, overflow: "hidden", backgroundColor: Clr.bgSoft, borderWidth: selected ? 3 : 0, borderColor: Clr.accent }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      ) : (
        <View className="flex-1 items-center justify-center">
          <Ionicons name={uri === null ? "alert-circle-outline" : "image-outline"} size={size > 90 ? 28 : 20} color={uri === null ? Clr.bad : Clr.faint} />
          {uri === null ? <Text className="text-[10px] text-muted mt-1">تعذّر الفتح</Text> : null}
        </View>
      )}
      {showKind ? (
        <View style={{ position: "absolute", bottom: 4, start: 4, backgroundColor: "rgba(15,23,42,0.72)", borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 }}>
          <Text style={{ color: "#fff", fontSize: 12 }}>{photoKindLabel(photo.kind)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
});
