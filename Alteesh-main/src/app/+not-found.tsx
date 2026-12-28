import { useRouter } from "expo-router";
import { EmptyState } from "@/components/ui/EmptyState";
import { Screen } from "@/components/ui/Screen";

/** مسار غير معروف (رابط قديم أو خاطئ): رسالة عربية ودودة وزر للرئيسية بدل الشاشة الإنجليزية الافتراضية. */
export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <Screen title="الصفحة غير موجودة">
      <EmptyState
        icon="alert-circle-outline"
        plain
        title="لم نجد هذه الصفحة"
        hint="قد يكون الرابط قديمًا. ارجع إلى الرئيسية وأكمل من هناك."
        actionLabel="الرئيسية"
        onAction={() => router.replace("/" as never)}
      />
    </Screen>
  );
}
