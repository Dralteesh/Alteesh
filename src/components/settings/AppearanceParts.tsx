import { toast } from "@/store/ui/useToast";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Logo } from "@/components/app/Logo";
import { ProcedureGlyph } from "@/components/clinic/tools/ProcedureIcon";
import { ProcedureImageSheet } from "@/components/clinic/tools/ProcedureImageSheet";
import { useRouter } from "expo-router";
import { useProcedures } from "@/hooks/clinic/useProcedures";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Text } from "@/components/ui/Text";
import { DEFAULT_TYPE_COLORS, PRESETS, SWATCHES, resolveTypeColors } from "@/constants/palette";
import { BUILTIN_TYPES, TYPE_META } from "@/constants/shiftTypes";
import { useActiveTypes } from "@/hooks/schedule/useActiveTypes";
import { useRole } from "@/hooks/clinic/useRole";
import { useTheme } from "@/hooks/ui/useTheme";
import { normalizeHex } from "@/lib/theme/color";
import { pickLogo } from "@/lib/theme/logo";
import { useSettings } from "@/store/settings/useSettings";
import type { ProcedureDef, ShiftType } from "@/types";


/** بيانات العيادة مشتركة بين الأعضاء: يعدّلها المالك والطبيب فقط، وغيرهما يراها للقراءة (الخادم يرفض كتابتهم أصلًا) */
export function ClinicOnly({ editable, children }: { editable: boolean; children: ReactNode }) {
  if (editable) return <>{children}</>;
  return (
    <View>
      <Text className="text-xs text-muted mb-2 leading-5">بيانات العيادة يضبطها مالك العيادة أو الطبيب، وتظهر لك للقراءة فقط.</Text>
      <View pointerEvents="none" style={{ opacity: 0.55 }}>
        {children}
      </View>
    </View>
  );
}

/** شعارات الإجراءات التي تظهر في الخط الزمني والمواعيد: اضغط شعارًا لتبديله أو قصّ صورة من المعرض */
export function ProcedureLogos() {
  const router = useRouter();
  const list = useProcedures();
  const [imgFor, setImgFor] = useState<ProcedureDef | null>(null);
  return (
    <Card>
      <Text className="text-xs text-muted mb-3 leading-5">اضغط أي شعار لتغييره: اختر شعارًا جاهزًا أو صورة من المعرض (مع قصّها وتدويرها). يظهر في الخط الزمني والمواعيد.</Text>
      <View className="flex-row flex-wrap gap-3">
        {list.map((p) => (
          <Pressable key={p.id} onPress={() => setImgFor(p)} className="items-center" style={{ width: 72 }} accessibilityLabel={`تغيير شعار ${p.name}`}>
            <View className="rounded-2xl border border-line bg-bg items-center justify-center" style={{ width: 64, height: 64 }}>
              <ProcedureGlyph icon={p.icon} size={48} />
            </View>
            <Text className="text-[11px] text-center mt-1" numberOfLines={2}>
              {p.name}
            </Text>
          </Pressable>
        ))}
      </View>
      <View className="mt-3">
        <Button label="إضافة وترتيب الإجراءات" icon="options-outline" variant="soft" onPress={() => router.push("/clinic/procedures" as never)} />
        <View className="mt-2">
          <Button label="كتالوج التشخيصات" icon="medkit-outline" variant="soft" onPress={() => router.push("/clinic/diagnosis-catalog" as never)} />
        </View>
      </View>
      <ProcedureImageSheet proc={imgFor} onClose={() => setImgFor(null)} />
    </Card>
  );
}

function ColorRow({ type }: { type: ShiftType }) {
  const typeColors = useSettings((s) => s.typeColors);
  const update = useSettings((s) => s.update);
  const current = resolveTypeColors(type, typeColors[type]);
  const [draft, setDraft] = useState(current.hex);
  const [open, setOpen] = useState(false);

  const set = (hex: string) => {
    const h = normalizeHex(hex);
    if (!h) return;
    setDraft(h);
    update({ typeColors: { ...typeColors, [type]: h } });
  };

  return (
    <View className="mb-3">
      <Pressable onPress={() => setOpen((o) => !o)} className="flex-row items-center gap-3">
        <View
          className="w-11 h-11 rounded-xl items-center justify-center"
          style={{ backgroundColor: current.hex }}
        >
          <Ionicons name={TYPE_META[type].icon} size={20} color={current.onSolid} />
        </View>
        <View className="flex-1">
          <Text w="semi">{TYPE_META[type].label}</Text>
          <Text className="text-xs text-muted" style={{ writingDirection: "ltr", textAlign: "right" }}>
            {current.hex}
          </Text>
        </View>
        <View className="rounded-lg px-2.5 py-1" style={{ backgroundColor: current.soft }}>
          <Text w="semi" className="text-xs" style={{ color: current.inkHex }}>
            معاينة
          </Text>
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={Clr.faint} />
      </Pressable>

      {open ? (
        <View className="mt-3">
          <View className="flex-row flex-wrap gap-2 mb-2">
            {SWATCHES.map((c) => (
              <Pressable
                key={c}
                onPress={() => set(c)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: c,
                  borderWidth: current.hex === c ? 3 : 0,
                  borderColor: Clr.ink,
                }}
              />
            ))}
          </View>
          <Field
            label="أو اكتب رمز اللون (Hex)"
            value={draft}
            onChangeText={(v) => {
              setDraft(v);
              if (normalizeHex(v)) set(v);
            }}
            placeholder="#2563EB"
            autoCapitalize="characters"
            autoCorrect={false}
            style={{ textAlign: "left", writingDirection: "ltr" }}
          />
          <Button
            label="إعادة اللون الافتراضي"
            variant="ghost"
            onPress={() => {
              const { [type]: _x, ...rest } = typeColors;
              update({ typeColors: rest });
              setDraft(DEFAULT_TYPE_COLORS[type]);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

function LogoPicker({
  title,
  hint,
  uri,
  icon,
  onChange,
}: {
  title: string;
  hint: string;
  uri: string;
  icon: "medkit" | "storefront" | "ribbon";
  onChange: (v: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const choose = async () => {
    setBusy(true);
    try {
      const v = await pickLogo();
      if (v) onChange(v);
    } catch {
      toast("تأكد من السماح للتطبيق بالوصول إلى الصور.", "warn");
    } finally {
      setBusy(false);
    }
  };
  return (
    <View className="flex-row items-center gap-3 mb-3">
      <Logo uri={uri} size={64} icon={icon} bg={icon === "storefront" ? Clr.good : Clr.ink} app={icon === "medkit"} />
      <View className="flex-1">
        <Text w="semi">{title}</Text>
        <Text className="text-xs text-muted mb-2">{hint}</Text>
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button label={busy ? "..." : uri ? "تغيير" : "اختيار صورة"} icon="image" variant="soft" small onPress={choose} />
          </View>
          {uri ? (
            <View className="flex-1">
              <Button label="إزالة" icon="trash-outline" variant="ghost" small onPress={() => onChange("")} />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}


/** ألوان الأنواع: قوالب جاهزة + تعديل لون كل نوع (للرئيسية) */
export function TypeColorsPanel() {
  useTheme();
  const s = useSettings();
  const typeColors = useSettings((x) => x.typeColors);
  const types = useActiveTypes();
  return (
    <View>
      <Text className="text-xs text-muted mb-3">تُطبَّق فورًا على التقويم والمهام والإضافة السريعة والودجت.</Text>
      <View className="flex-row flex-wrap gap-2 mb-3">
        {PRESETS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => s.update({ typeColors: p.id === "default" ? {} : { ...p.colors } })}
            className="rounded-xl border border-line px-3 py-2"
          >
            <View className="flex-row gap-1 mb-1">
              {BUILTIN_TYPES.map((t) => (
                <View key={t} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: p.colors[t] }} />
              ))}
            </View>
            <Text w="semi" className="text-xs">
              {p.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {types.map((t) => (
        <ColorRow key={`${t}:${typeColors[t] ?? ""}`} type={t} />
      ))}
    </View>
  );
}

/** اسم التطبيق وشعاره (للرئيسية) */
export function AppIdentityPanel() {
  const s = useSettings();
  return (
    <View>
      <Field label="اسم التطبيق (اختياري)" value={s.appName} onChangeText={(v) => s.update({ appName: v })} placeholder="Dentist Planner" />
      <LogoPicker
        title="شعار التطبيق"
        hint="الافتراضي: شعار Dentist Planner. يظهر في الشاشة الرئيسية"
        uri={s.logo}
        icon="medkit"
        onChange={(v) => s.update({ logo: v })}
      />
    </View>
  );
}

/** هوية العيادة: الاسم والشعار (للعيادة) */
export function ClinicIdentityPanel() {
  const s = useSettings();
  const canEditClinic = useRole().can("clinic_settings", true);
  return (
    <ClinicOnly editable={canEditClinic}>
      <View>
        <Field label="اسم العيادة" value={s.clinicName} onChangeText={(v) => s.update({ clinicName: v })} placeholder="عيادة د. ..." />
        <LogoPicker
          title="شعار العيادة"
          hint="يظهر في رأسية العيادة"
          uri={s.clinicLogo}
          icon="storefront"
          onChange={(v) => s.update({ clinicLogo: v })}
        />
      </View>
    </ClinicOnly>
  );
}

/** بيانات ترويسة مستندات PDF (للعيادة) */
export function ClinicDocsPanel() {
  const s = useSettings();
  const canEditClinic = useRole().can("clinic_settings", true);
  return (
    <ClinicOnly editable={canEditClinic}>
      <View>
        <Text className="text-xs text-muted mb-2 leading-5">تظهر هذه البيانات في ترويسة كل مستند (وصفة، فاتورة، كشف حساب...). اترك الحقل فارغًا لإخفائه.</Text>
        <Field label="الاختصاص" value={s.clinicSpecialty} onChangeText={(v) => s.update({ clinicSpecialty: v })} placeholder="طبيب أسنان — جراحة الفم والفكين" />
        <Field label="هاتف العيادة" value={s.clinicPhone} onChangeText={(v) => s.update({ clinicPhone: v })} keyboardType="phone-pad" placeholder="+963 ..." />
        <Field label="العنوان" value={s.clinicAddress} onChangeText={(v) => s.update({ clinicAddress: v })} placeholder="المدينة - الشارع - بجانب ..." />
        <Field label="رقم الترخيص / التسجيل" value={s.clinicLicense} onChangeText={(v) => s.update({ clinicLicense: v })} />
        <LogoPicker
          title="الختم (اختياري)"
          hint="صورة الختم تظهر في خانة الختم أسفل المستند؛ دونها تبقى الخانة فارغة للختم اليدوي"
          uri={s.clinicStamp}
          icon="ribbon"
          onChange={(v) => s.update({ clinicStamp: v })}
        />
        <Text w="semi" className="text-sm mt-3 mb-1.5">
          لغة المستندات
        </Text>
        <Segmented
          value={s.docLang}
          onChange={(v) => s.update({ docLang: v })}
          options={[
            { value: "ar", label: "عربي فقط" },
            { value: "both", label: "عربي + English" },
          ]}
        />
      </View>
    </ClinicOnly>
  );
}
