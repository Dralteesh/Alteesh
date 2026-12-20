import { toast } from "@/store/useToast";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Share, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { ACTION_LABEL, createInvite, joinClinic, listAudit, listMemberGrants, listMembers, orgError, removeMember, renameClinic, ROLE_LABEL, setMemberGrants, tableLabel, useOrg, type AuditRow, type ClinicRole, type Member } from "@/lib/clinicOrg";
import { MemberPermsSheet } from "@/components/clinic/MemberPermsSheet";
import type { Grants } from "@/lib/permissions";
import { runSync, switchClinic } from "@/lib/syncRunner";
import { useAuth } from "@/store/useAuth";
import { useClinicBento } from "@/hooks/useBento";
import { BBig, BBtn, BChip, BChipRow, BInput, BListCard, BListRow, BSectionTitle, BSub, BTile, BTileHead } from "@/components/bento/kit";
import { B } from "@/design/bento";

type InviteRole = Exclude<ClinicRole, "owner">;
const INVITE_ROLES: { id: InviteRole; label: string; hint: string }[] = [
  { id: "doctor", label: "طبيب", hint: "كل الصلاحيات عدا إدارة الأعضاء" },
  { id: "secretary", label: "سكرتارية", hint: "مواعيد ومرضى ودفعات، بلا البيانات الطبية" },
  { id: "nurse", label: "ممرضة", hint: "تعدّل المرضى والجلسات والفحوص والتعقيم والمخزون، وترى المواعيد والوصفات والخطط والأسعار، بلا الدفعات والمصاريف والأرباح" },
  { id: "assistant", label: "مساعد", hint: "قراءة فقط: المواعيد والمرضى والمخبر والمخزون والتعقيم والأسعار والأدوية، بلا أي تعديل" },
];
const NO_GRANTS: Grants = {};

export default function ClinicMembersScreen() {
  const bento = useClinicBento();
  const userId = useAuth((s) => s.session?.user.id);
  const clinics = useOrg((s) => s.clinics);
  const activeId = useOrg((s) => s.activeId);
  const active = clinics.find((c) => c.id === activeId) ?? null;
  const isOwner = active?.role === "owner";

  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [inviteRole, setInviteRole] = useState<InviteRole>("secretary");
  const [code, setCode] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [audit, setAudit] = useState<AuditRow[] | null>(null);
  const [newName, setNewName] = useState("");
  // صلاحيات قابلة للتعديل (المالك): تخصيص كل عضو، وتخصيص مسبق لرمز الدعوة
  const [grantsMap, setGrantsMap] = useState<Record<string, Grants>>({});
  const [editing, setEditing] = useState<Member | null>(null);
  const [inviteGrants, setInviteGrants] = useState<Grants>(NO_GRANTS);
  const [invitePerms, setInvitePerms] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      await useOrg.getState().load(userId, true);
      const a = useOrg.getState().active();
      setMembers(a ? await listMembers(a.id) : []);
      // التخصيصات: للمالك فقط، وفشلها (قبل تطبيق 0022) لا يمنع بقية الشاشة
      setGrantsMap(a?.role === "owner" ? await listMemberGrants(a.id).catch(() => ({})) : {});
    } catch (e) {
      Alert.alert("تعذّر التحميل", orgError(e));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh, activeId]);

  if (!userId || !active) {
    return (
      <Screen title="العيادة والأعضاء" back>
        <Card>
          <Text className="text-muted">سجّل الدخول من «الحساب والمزامنة» أولًا.</Text>
          {loading ? <ActivityIndicator className="mt-3" /> : null}
        </Card>
      </Screen>
    );
  }

  const makeInvite = async () => {
    setBusy(true);
    try {
      setCode(await createInvite(active.id, inviteRole, 7, inviteGrants));
    } catch (e) {
      Alert.alert("تعذّر إنشاء الدعوة", orgError(e));
    } finally {
      setBusy(false);
    }
  };

  const pickInviteRole = (r: InviteRole) => {
    setInviteRole(r);
    setInviteGrants(NO_GRANTS); // التخصيص المسبق يخص قالب دور بعينه
    setCode(null);
  };

  const saveGrants = async (g: Grants) => {
    if (!editing) return;
    setBusy(true);
    try {
      await setMemberGrants(active.id, editing.uid, g);
      setEditing(null);
      await refresh();
      toast("حُفظت الصلاحيات", "success");
    } catch (e) {
      Alert.alert("تعذّر حفظ الصلاحيات", orgError(e));
    } finally {
      setBusy(false);
    }
  };

  const permsSheets = (
    <>
      <MemberPermsSheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={`صلاحيات ${editing?.name || editing?.email || "العضو"}`}
        role={(editing?.role ?? "assistant") as Exclude<ClinicRole, "owner">}
        initial={(editing && grantsMap[editing.uid]) || NO_GRANTS}
        busy={busy}
        onSave={saveGrants}
      />
      <MemberPermsSheet
        visible={invitePerms}
        onClose={() => setInvitePerms(false)}
        title={`صلاحيات الدعوة (${ROLE_LABEL[inviteRole]})`}
        role={inviteRole}
        initial={inviteGrants}
        saveLabel="اعتماد التخصيص"
        onSave={(g) => {
          setInviteGrants(g);
          setInvitePerms(false);
          setCode(null);
        }}
      />
    </>
  );
  const inviteCustomCount = Object.keys(inviteGrants).length;
  const canEditPerms = (m: Member) => isOwner && m.role !== "owner";

  const showAudit = async () => {
    setBusy(true);
    try {
      setAudit(await listAudit(active.id, 50));
    } catch (e) {
      Alert.alert("تعذّر تحميل السجل", orgError(e));
    } finally {
      setBusy(false);
    }
  };

  const rename = async () => {
    setBusy(true);
    try {
      await renameClinic(active.id, newName);
      setNewName("");
      await refresh();
    } catch (e) {
      Alert.alert("تعذّرت إعادة التسمية", orgError(e));
    } finally {
      setBusy(false);
    }
  };

  const confirmRemove = (m: Member) => {
    const self = m.uid === userId;
    Alert.alert(self ? "مغادرة العيادة" : "إزالة عضو", self ? `ستغادر «${active.name}» وتُمسح بياناتها من هذا الجهاز.` : `إزالة ${m.name || m.email || "العضو"} من العيادة؟ يفقد الوصول فورًا.`, [
      { text: "إلغاء", style: "cancel" },
      {
        text: self ? "مغادرة" : "إزالة",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            await removeMember(active.id, m.uid);
            if (self) await runSync(userId, true); // يعود لعيادتك الشخصية ويمسح بيانات هذه العيادة محليًا
            await refresh();
          } catch (e) {
            Alert.alert("تعذّرت العملية", orgError(e));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const join = async () => {
    if (joinCode.trim().length < 6) {
      toast("أدخل رمز الدعوة كاملًا.", "warn");
      return;
    }
    setBusy(true);
    try {
      const cid = await joinClinic(joinCode);
      await useOrg.getState().load(userId, true);
      setJoinCode("");
      Alert.alert("تم الانضمام", "هل تنتقل الآن إلى هذه العيادة؟ ستُرفع تغييراتك الحالية أولًا ثم تُستبدل بيانات العيادة على هذا الجهاز ببياناتها.", [
        { text: "لاحقًا", style: "cancel" },
        { text: "انتقل", onPress: () => doSwitch(cid) },
      ]);
    } catch (e) {
      Alert.alert("تعذّر الانضمام", orgError(e));
    } finally {
      setBusy(false);
    }
  };

  const doSwitch = async (id: string) => {
    setBusy(true);
    try {
      await switchClinic(userId, id);
      await refresh();
    } catch (e: any) {
      Alert.alert("لم يتم التبديل", `تعذّر رفع تغييراتك الحالية فتوقّفنا كي لا تضيع بياناتك.\n${orgError(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const askSwitch = (id: string, name: string) =>
    Alert.alert("تبديل العيادة", `الانتقال إلى «${name}»؟ تُرفع تغييراتك الحالية ثم تُستبدل بيانات العيادة على هذا الجهاز.`, [
      { text: "إلغاء", style: "cancel" },
      { text: "انتقل", onPress: () => doSwitch(id) },
    ]);

  if (bento) {
    return (
      <Screen
        title="العيادة والأعضاء"
        back
        stats={[{ label: "الأعضاء", value: members.length }, { label: "دورك", value: ROLE_LABEL[active.role] }]}
      >
        <BTile tone="light">
          <BTileHead label="العيادة الحالية" icon="gear" />
          <BBig size={20}>{active.name}</BBig>
          <BSub>دورك: {ROLE_LABEL[active.role]}</BSub>
          {clinics.length > 1 ? (
            <>
              <BSub size={12}>عياداتك</BSub>
              <BChipRow>
                {clinics.map((c) => (
                  <BChip key={c.id} label={`${c.name} · ${ROLE_LABEL[c.role]}`} selected={c.id === active.id} onPress={() => c.id !== active.id && askSwitch(c.id, c.name)} />
                ))}
              </BChipRow>
            </>
          ) : null}
        </BTile>

        <BSectionTitle title={`الأعضاء ${loading ? "…" : `(${members.length})`}`} />
        <BListCard>
          {members.map((m, i) => (
            <BListRow
              key={m.uid}
              title={`${m.name || m.email || "عضو"}${m.uid === userId ? " (أنت)" : ""}`}
              sub={`${ROLE_LABEL[m.role]}${grantsMap[m.uid] && Object.keys(grantsMap[m.uid]).length ? " · صلاحيات مخصَّصة" : ""}${m.email && m.name ? ` · ${m.email}` : ""}`}
              last={i === members.length - 1}
              trailing={
                m.role !== "owner" && (isOwner || m.uid === userId) ? (
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    {canEditPerms(m) ? <BBtn label="الصلاحيات" variant="outline" flex={false} disabled={busy} onPress={() => setEditing(m)} /> : null}
                    <BBtn label={m.uid === userId ? "مغادرة" : "إزالة"} variant="bad" flex={false} disabled={busy} onPress={() => confirmRemove(m)} />
                  </View>
                ) : undefined
              }
            />
          ))}
        </BListCard>

        {isOwner ? (
          <>
            <BSectionTitle title="دعوة عضو" />
            <BTile tone="beige">
              <BChipRow>
                {INVITE_ROLES.map((r) => (
                  <BChip key={r.id} label={r.label} selected={inviteRole === r.id} onPress={() => pickInviteRole(r.id)} />
                ))}
              </BChipRow>
              <BSub tone="beige" size={12}>
                {INVITE_ROLES.find((r) => r.id === inviteRole)?.hint}
              </BSub>
              <BBtn label={inviteCustomCount ? `تخصيص الصلاحيات مسبقًا (${inviteCustomCount})` : "تخصيص الصلاحيات مسبقًا (اختياري)"} variant="outline" flex={false} onPress={() => setInvitePerms(true)} />
              <BBtn label="إنشاء رمز دعوة (صالح 7 أيام)" icon="person-add" flex={false} disabled={busy} onPress={makeInvite} />
              {code ? (
                <View style={{ alignItems: "center", gap: 6, marginTop: 4 }}>
                  <Text w="bold" style={{ fontSize: 26, letterSpacing: 4, color: B.ink }} selectable>
                    {code}
                  </Text>
                  <BSub tone="beige" size={12}>
                    يُستعمل مرة واحدة. أرسله للعضو ليُدخله في «انضمام لعيادة».
                  </BSub>
                  <BBtn label="مشاركة الرمز" icon="share-social" variant="outline" flex={false} onPress={() => Share.share({ message: `رمز الانضمام إلى عيادة «${active.name}» (${ROLE_LABEL[inviteRole]}): ${code}` })} />
                </View>
              ) : null}
            </BTile>

            <BSectionTitle title="إدارة العيادة" />
            <BTile tone="light">
              <BInput label="اسم جديد للعيادة" value={newName} onChangeText={setNewName} />
              <BBtn label="إعادة تسمية" variant="outline" flex={false} disabled={busy || !newName.trim()} onPress={rename} />
              <BBtn label={audit ? "تحديث سجل النشاط" : "سجل النشاط (آخر 50)"} icon="time" variant="outline" flex={false} disabled={busy} onPress={showAudit} />
            </BTile>
            {audit ? (
              <BListCard title="سجل النشاط">
                {audit.length === 0 ? <Text style={{ fontSize: 13, color: B.muted, paddingVertical: 12 }}>لا نشاط مسجَّل بعد.</Text> : null}
                {audit.map((a, i) => (
                  <View key={i} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: B.line2 }}>
                    <Text style={{ fontSize: 13, color: B.ink }}>
                      <Text w="semi" style={{ color: B.ink }}>{a.who}</Text> {ACTION_LABEL[a.action]} {tableLabel(a.table)}
                      {a.label ? ` «${a.label}»` : ""}
                    </Text>
                    <Text style={{ fontSize: 12, color: B.muted }}>{new Date(a.at).toLocaleString("ar")}</Text>
                  </View>
                ))}
              </BListCard>
            ) : null}
          </>
        ) : null}

        <BSectionTitle title="انضمام لعيادة" />
        <BTile tone="blue">
          <BInput label="رمز الدعوة" value={joinCode} onChangeText={(t: string) => setJoinCode(t.toUpperCase())} autoCapitalize="characters" autoCorrect={false} />
          <BBtn label="انضمام" icon="enter" variant="outline" flex={false} disabled={busy} onPress={join} />
        </BTile>
        <Text style={{ fontSize: 12, color: B.muted, marginBottom: 16 }}>
          بيانات العيادة مشتركة بين أعضائها وتُستبدل على هذا الجهاز عند تبديل العيادة. مخطّطك الشخصي (المناوبات والصلاة والمنبّهات) يبقى لك وحدك.
        </Text>
        {permsSheets}
      </Screen>
    );
  }

  return (
    <Screen title="العيادة والأعضاء" back>
      <Card>
        <Text w="bold" className="text-lg">
          {active.name}
        </Text>
        <Text className="text-muted text-sm mt-1">دورك: {ROLE_LABEL[active.role]}</Text>
        {clinics.length > 1 ? (
          <View className="mt-3">
            <Text className="text-muted text-xs mb-2">عياداتك</Text>
            <View className="flex-row flex-wrap gap-2">
              {clinics.map((c) => (
                <Chip key={c.id} label={`${c.name} · ${ROLE_LABEL[c.role]}`} selected={c.id === active.id} onPress={() => c.id !== active.id && askSwitch(c.id, c.name)} />
              ))}
            </View>
          </View>
        ) : null}
      </Card>

      <Text w="semi" className="mt-4 mb-2">
        الأعضاء {loading ? "…" : `(${members.length})`}
      </Text>
      <Card>
        {members.map((m, i) => (
          <View key={m.uid} className={`flex-row items-center justify-between py-2 ${i ? "border-t border-line" : ""}`}>
            <View style={{ flex: 1 }}>
              <Text w="semi">{m.name || m.email || "عضو"}{m.uid === userId ? " (أنت)" : ""}</Text>
              <Text className="text-muted text-xs">
                {ROLE_LABEL[m.role]}
                {grantsMap[m.uid] && Object.keys(grantsMap[m.uid]).length ? " · صلاحيات مخصَّصة" : ""}
                {m.email && m.name ? ` · ${m.email}` : ""}
              </Text>
            </View>
            {m.role !== "owner" && (isOwner || m.uid === userId) ? (
              <View className="flex-row gap-2">
                {canEditPerms(m) ? <Button small variant="outline" label="الصلاحيات" disabled={busy} onPress={() => setEditing(m)} /> : null}
                <Button small variant="danger" label={m.uid === userId ? "مغادرة" : "إزالة"} disabled={busy} onPress={() => confirmRemove(m)} />
              </View>
            ) : null}
          </View>
        ))}
      </Card>

      {isOwner ? (
        <>
          <Text w="semi" className="mt-4 mb-2">
            دعوة عضو
          </Text>
          <Card>
            <View className="flex-row flex-wrap gap-2 mb-2">
              {INVITE_ROLES.map((r) => (
                <Chip key={r.id} label={r.label} selected={inviteRole === r.id} onPress={() => pickInviteRole(r.id)} />
              ))}
            </View>
            <Text className="text-muted text-xs mb-3">{INVITE_ROLES.find((r) => r.id === inviteRole)?.hint}</Text>
            <Button
              label={inviteCustomCount ? `تخصيص الصلاحيات مسبقًا (${inviteCustomCount})` : "تخصيص الصلاحيات مسبقًا (اختياري)"}
              variant="outline"
              onPress={() => setInvitePerms(true)}
            />
            <View className="h-2" />
            <Button label="إنشاء رمز دعوة (صالح 7 أيام)" icon="person-add" disabled={busy} onPress={makeInvite} />
            {code ? (
              <View className="mt-3 items-center">
                <Text w="bold" style={{ fontSize: 26, letterSpacing: 4 }} selectable>
                  {code}
                </Text>
                <Text className="text-muted text-xs mt-1">يُستعمل مرة واحدة. أرسله للعضو ليُدخله في «انضمام لعيادة».</Text>
                <View className="h-2" />
                <Button small variant="outline" label="مشاركة الرمز" icon="share-social" onPress={() => Share.share({ message: `رمز الانضمام إلى عيادة «${active.name}» (${ROLE_LABEL[inviteRole]}): ${code}` })} />
              </View>
            ) : null}
          </Card>
        </>
      ) : null}

      {isOwner ? (
        <>
          <Text w="semi" className="mt-4 mb-2">
            إدارة العيادة
          </Text>
          <Card>
            <Field label="اسم جديد للعيادة" value={newName} onChangeText={setNewName} />
            <Button label="إعادة تسمية" variant="outline" disabled={busy || !newName.trim()} onPress={rename} />
            <View className="h-3" />
            <Button label={audit ? "تحديث سجل النشاط" : "سجل النشاط (آخر 50)"} icon="time" variant="outline" disabled={busy} onPress={showAudit} />
            {audit ? (
              <View className="mt-3">
                {audit.length === 0 ? <Text className="text-muted text-sm">لا نشاط مسجَّل بعد.</Text> : null}
                {audit.map((a, i) => (
                  <View key={i} className={`py-2 ${i ? "border-t border-line" : ""}`}>
                    <Text className="text-sm">
                      <Text w="semi">{a.who}</Text> {ACTION_LABEL[a.action]} {tableLabel(a.table)}
                      {a.label ? ` «${a.label}»` : ""}
                    </Text>
                    <Text className="text-muted text-xs">{new Date(a.at).toLocaleString("ar")}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </Card>
        </>
      ) : null}

      <Text w="semi" className="mt-4 mb-2">
        انضمام لعيادة
      </Text>
      <Card>
        <Field label="رمز الدعوة" value={joinCode} onChangeText={(t: string) => setJoinCode(t.toUpperCase())} autoCapitalize="characters" autoCorrect={false} />
        <Button label="انضمام" icon="enter" variant="outline" disabled={busy} onPress={join} />
      </Card>
      <Text className="text-muted text-xs mt-3 mb-6">
        بيانات العيادة مشتركة بين أعضائها وتُستبدل على هذا الجهاز عند تبديل العيادة. مخطّطك الشخصي (المناوبات والصلاة والمنبّهات) يبقى لك وحدك.
      </Text>
      {permsSheets}
    </Screen>
  );
}
