import { deleteWithUndo } from "@/lib/undoDelete";
import { toast } from "@/store/useToast";
import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useState } from "react";
import { Alert, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Fab } from "@/components/ui/Fab";
import { Field, FieldRow } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { useRole } from "@/hooks/useRole";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { useTheme } from "@/hooks/useTheme";
import { fmtUsd } from "@/lib/currency";
import { fmtMoney, parseAmount } from "@/lib/format";
import { useExtras } from "@/store/useExtras";
import { useSettings } from "@/store/useSettings";
import type { PriceItem, TreatmentPackage } from "@/types/extras";
import { useProcedures } from "@/hooks/useProcedures";
import { useClinicBento } from "@/hooks/useBento";
import { BBtn, BEmpty, BListCard, BListRow, BSectionTitle } from "@/components/bento/kit";
import { B } from "@/design/bento";

/** قائمة أسعار الإجراءات: تُستعمل في «جلسة سريعة» داخل ملف المريض */
export default function PricesScreen() {
  const { can } = useRole();
  const rw = can("clinic_price_list", true);
  const canPkg = can("clinic_packages");
  const canPkgW = can("clinic_packages", true);
  const procedures = useProcedures();
  useTheme();
  const bento = useClinicBento();
  const currency = useSettings((s) => s.currency);
  const items = useExtras((s) => s.priceList);
  const addPrice = useExtras((s) => s.addPrice);
  const updatePrice = useExtras((s) => s.updatePrice);
  const removePrice = useExtras((s) => s.removePrice);
  const green = TYPE_META.private.hex;
  const packages = useExtras((s) => s.packages);
  const addPackage = useExtras((s) => s.addPackage);
  const updatePackage = useExtras((s) => s.updatePackage);
  const removePackage = useExtras((s) => s.removePackage);
  const [pkgOpen, setPkgOpen] = useState(false);
  const [pkgId, setPkgId] = useState<string | null>(null);
  const [pkgName, setPkgName] = useState("");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgProcs, setPkgProcs] = useState<string[]>([]);
  const openPkg = (p?: TreatmentPackage) => {
    if (!canPkgW) return;
    setPkgId(p?.id ?? null);
    setPkgName(p?.name ?? "");
    setPkgPrice(p ? String(p.price) : "");
    setPkgProcs(p?.procedures ?? []);
    setPkgOpen(true);
  };
  const savePkg = () => {
    const n = pkgName.trim();
    const v = parseAmount(pkgPrice);
    if (!n) return toast("اكتب اسم الحزمة", "warn");
    if (pkgProcs.length < 2) return toast("اختر إجرائين على الأقل", "warn");
    if (v <= 0) return toast("اكتب سعر الحزمة", "warn");
    if (pkgId) updatePackage(pkgId, { name: n, price: v, procedures: pkgProcs });
    else addPackage({ name: n, price: v, procedures: pkgProcs });
    setPkgOpen(false);
  };

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [cur, setCur] = useState<PriceItem["currency"]>("base");

  const openNew = () => {
    setEditId(null);
    setName("");
    setPrice("");
    setCur("base");
    setOpen(true);
  };
  const openEdit = (p: PriceItem) => {
    if (!rw) return;
    setEditId(p.id);
    setName(p.name);
    setPrice(String(p.price));
    setCur(p.currency);
    setOpen(true);
  };
  const save = () => {
    const n = name.trim();
    const v = parseAmount(price);
    if (!n) return toast("اكتب اسم الإجراء", "warn");
    if (v <= 0) return toast("اكتب سعرًا أكبر من صفر", "warn");
    if (editId) updatePrice(editId, { name: n, price: v, currency: cur });
    else addPrice({ name: n, price: v, currency: cur });
    setOpen(false);
  };
  const importDefaults = () => {
    const have = new Set(items.map((i) => i.name));
    const missing = procedures.filter((p) => !have.has(p.name));
    if (!missing.length) return toast("كلها موجودة", "warn");
    Alert.alert("استيراد الإجراءات", `ستُضاف ${missing.length} إجراءات بسعر صفر لتعدّل أسعارها بنفسك.`, [
      { text: "إلغاء", style: "cancel" },
      { text: "استيراد", onPress: () => missing.forEach((p) => addPrice({ name: p.name, price: 0, currency: "base", minutes: p.minutes })) },
    ]);
  };

  const fmt = (p: PriceItem) => (p.currency === "USD" ? fmtUsd(p.price) : fmtMoney(p.price, currency));

  const iconBtn = { width: 44, height: 44, alignItems: "center", justifyContent: "center" } as const;
  const priceActions = (p: PriceItem) =>
    rw ? (
      <View style={{ flexDirection: "row" }}>
        <Pressable accessibilityLabel={p.active ? "إخفاء البند" : "إظهار البند"} style={iconBtn} onPress={() => updatePrice(p.id, { active: !p.active })}>
          <Ionicons name={p.active ? "eye" : "eye-off"} size={20} color={B.muted} />
        </Pressable>
        <Pressable
          accessibilityLabel="حذف البند"
          style={iconBtn}
          onPress={() => deleteWithUndo(useExtras, "priceList", p.id, () => removePrice(p.id), "حُذف البند")}
        >
          <Ionicons name="trash-outline" size={20} color={B.badInk} />
        </Pressable>
      </View>
    ) : undefined;
  const pkgActions = (p: TreatmentPackage) =>
    canPkgW ? (
      <Pressable
        accessibilityLabel="حذف الحزمة"
        style={iconBtn}
        onPress={() => deleteWithUndo(useExtras, "packages", p.id, () => removePackage(p.id), "حُذفت الحزمة")}
      >
        <Ionicons name="trash-outline" size={20} color={B.badInk} />
      </Pressable>
    ) : undefined;
  const noPrice = items.filter((i) => i.price <= 0).length;

  return (
    <Screen title="أسعار الإجراءات" subtitle="لتسجيل الجلسات بنقرتين" back
      stats={[{ label: "الإجراءات", value: items.length }, { label: "بلا سعر", value: noPrice }]}
      cta={bento && rw ? { label: "بند جديد", onPress: openNew, icon: "add" } : undefined}
      overlay={rw && !bento ? <Fab color={green} onPress={openNew} /> : undefined}>
      {bento ? (
        <>
          {items.length === 0 ? (
            <BEmpty icon="tag" title="لا أسعار بعد" hint="أضف الإجراءات التي تعملها مع أسعارها" actionLabel={rw ? "استيراد الإجراءات الشائعة" : undefined} onAction={rw ? importDefaults : undefined} />
          ) : (
            <>
              <BListCard>
                {items.map((p, i) => (
                  <BListRow
                    key={p.id}
                    title={p.name}
                    sub={p.active ? "فعّال" : undefined}
                    value={p.price > 0 ? fmt(p) : "بلا سعر"}
                    pill={p.active ? undefined : "مخفي"}
                    pillTone="gray"
                    onPress={rw ? () => openEdit(p) : undefined}
                    last={i === items.length - 1}
                    trailing={priceActions(p)}
                  />
                ))}
              </BListCard>
              {rw ? <BBtn label="استيراد الإجراءات الشائعة" icon="download" variant="soft" flex={false} onPress={importDefaults} /> : null}
            </>
          )}
          {canPkg ? (
            <>
              <BSectionTitle title="الحزم (سعر واحد لعدة إجراءات)" action={canPkgW ? "حزمة جديدة" : undefined} onAction={() => openPkg()} />
              {packages.length === 0 ? (
                <BEmpty icon="tag" title="لا حزم بعد" hint="اجمع إجرائين أو أكثر بسعر واحد" />
              ) : (
                <BListCard>
                  {packages.map((p, i) => (
                    <BListRow
                      key={p.id}
                      title={p.name}
                      sub={p.procedures.join(" + ")}
                      value={fmtMoney(p.price, currency)}
                      onPress={canPkgW ? () => openPkg(p) : undefined}
                      last={i === packages.length - 1}
                      trailing={pkgActions(p)}
                    />
                  ))}
                </BListCard>
              )}
            </>
          ) : null}
        </>
      ) : items.length === 0 ? (
        <>
          <EmptyState icon="pricetags-outline" title="لا أسعار بعد" hint="أضف الإجراءات التي تعملها مع أسعارها" />
          {rw ? <Button label="استيراد الإجراءات الشائعة" icon="download" variant="soft" type="private" onPress={importDefaults} /> : null}
        </>
      ) : (
        <>
          {items.map((p) => (
            <Card key={p.id} className="mb-2.5" >
              <View className="flex-row items-center gap-3">
                <Pressable className="flex-1" onPress={() => openEdit(p)}>
                  <Text w="semi" style={{ opacity: p.active ? 1 : 0.4 }}>
                    {p.name}
                  </Text>
                  <Text className="text-xs text-muted">{p.active ? "فعّال" : "مخفي"}</Text>
                </Pressable>
                <Text w="bold" style={{ color: p.price > 0 ? Clr.goodInk : Clr.warn }}>
                  {p.price > 0 ? fmt(p) : "بلا سعر"}
                </Text>
                {rw ? <><Pressable hitSlop={10} onPress={() => updatePrice(p.id, { active: !p.active })}>
                  <Ionicons name={p.active ? "eye" : "eye-off"} size={20} color={Clr.mute} />
                </Pressable>
                <Pressable
                  hitSlop={10}
                  onPress={() =>
                    deleteWithUndo(useExtras, "priceList", p.id, () => removePrice(p.id), "حُذف البند")
                  }
                >
                  <Ionicons name="trash-outline" size={20} color={Clr.bad} />
                </Pressable></> : null}
              </View>
            </Card>
          ))}
          {rw ? <View className="mt-2">
            <Button label="استيراد الإجراءات الشائعة" icon="download" variant="soft" small onPress={importDefaults} />
          </View> : null}
        </>
      )}

      {!bento && canPkg ? <>
      <Text w="bold" className="mt-6 mb-2">
        الحزم (سعر واحد لعدة إجراءات)
      </Text>
      {packages.map((p) => (
        <Card key={p.id} className="mb-2.5">
          <View className="flex-row items-center gap-3">
            <Pressable className="flex-1" onPress={() => openPkg(p)}>
              <Text w="semi">{p.name}</Text>
              <Text className="text-xs text-muted">{p.procedures.join(" + ")}</Text>
            </Pressable>
            <Text w="bold" style={{ color: Clr.goodInk }}>{fmtMoney(p.price, currency)}</Text>
            {canPkgW ? <Pressable
              hitSlop={10}
              onPress={() =>
                deleteWithUndo(useExtras, "packages", p.id, () => removePackage(p.id), "حُذفت الحزمة")
              }
            >
              <Ionicons name="trash-outline" size={20} color={Clr.bad} />
            </Pressable> : null}
          </View>
        </Card>
      ))}
      {canPkgW ? <Button label="حزمة جديدة" icon="gift-outline" variant="soft" type="private" onPress={() => openPkg()} /> : null}
      </> : null}

      <Sheet visible={pkgOpen} onClose={() => setPkgOpen(false)} title={pkgId ? "تعديل الحزمة" : "حزمة جديدة"}>
        <Field label="اسم الحزمة" value={pkgName} onChangeText={setPkgName} placeholder="مثال: تبييض + تنظيف" />
        <FieldRow label="الإجراءات (اختر اثنين أو أكثر)">
          <View className="flex-row flex-wrap gap-2">
            {procedures.map((pr) => (
              <Chip
                key={pr.id}
                label={pr.name}
                selected={pkgProcs.includes(pr.name)}
                color={green}
                onPress={() => setPkgProcs((cur) => (cur.includes(pr.name) ? cur.filter((x) => x !== pr.name) : [...cur, pr.name]))}
              />
            ))}
          </View>
        </FieldRow>
        <Field label={`سعر الحزمة (${currency})`} value={pkgPrice} onChangeText={setPkgPrice} keyboardType="decimal-pad" />
        <Button label="حفظ" icon="checkmark" type="private" onPress={savePkg} />
      </Sheet>

      <Sheet visible={open} onClose={() => setOpen(false)} title={editId ? "تعديل البند" : "بند جديد"}>
        <Field label="الإجراء" value={name} onChangeText={setName} placeholder="مثال: حشوة تجميلية" />
        <FieldRow label="عملة السعر">
          <View className="flex-row gap-2">
            <Chip label={currency} selected={cur === "base"} color={green} onPress={() => setCur("base")} />
            <Chip label="$ دولار" selected={cur === "USD"} color={green} onPress={() => setCur("USD")} />
          </View>
        </FieldRow>
        <Field label="السعر" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0" />
        <Button label="حفظ" icon="checkmark" type="private" onPress={save} />
      </Sheet>
    </Screen>
  );
}
