import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Sheet } from "@/components/ui/Sheet";
import { Text } from "@/components/ui/Text";
import { ROLE_LABEL, type ClinicRole } from "@/lib/account/clinicOrg";
import { AREAS, AREA_GROUPS, LEVEL_LABEL, diffFromTemplate, effectiveLevels, roleTemplate, type AreaId, type Grants, type Level } from "@/lib/account/permissions";

/**
 * محرّر صلاحيات عضو (أو تخصيص مسبق لرمز دعوة): لكل «مجال» ثلاثة خيارات (لا / يرى / يعدّل) تبدأ من قالب دوره.
 * يحفظ فقط ما يخالف القالب، فتبقى قوالب الأدوار مرجعًا. الخادم هو الذي يفرض (0022)؛ هذا يحرّر التخصيص فقط.
 */
export function MemberPermsSheet({
  visible,
  onClose,
  title,
  role,
  initial,
  busy,
  saveLabel = "حفظ",
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  role: Exclude<ClinicRole, "owner">;
  initial: Grants;
  busy?: boolean;
  saveLabel?: string;
  onSave: (g: Grants) => void;
}) {
  const [levels, setLevels] = useState(() => effectiveLevels(role, initial));
  useEffect(() => {
    if (visible) setLevels(effectiveLevels(role, initial));
  }, [visible, role, initial]);

  const base = roleTemplate(role);
  const changed = Object.keys(diffFromTemplate(role, levels)).length;
  const set = (a: AreaId, v: Level) => setLevels((l) => ({ ...l, [a]: v }));

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <Text className="text-muted text-sm mb-3">
        تبدأ من صلاحيات دور «{ROLE_LABEL[role]}». غيّر ما تريد ثم احفظ؛ يسري التغيير فورًا في الخادم. إدارة الأعضاء والدعوات وسجل النشاط تبقى للمالك فقط.
      </Text>
      {AREA_GROUPS.map((g) => (
        <View key={g} className="mb-3">
          <Text w="semi" className="mb-1.5">
            {g}
          </Text>
          {AREAS.filter((a) => a.group === g).map((a) => {
            const custom = levels[a.id] !== base[a.id];
            return (
              <View key={a.id} className="py-2 border-t border-line">
                <Text className="text-sm mb-1.5">
                  {a.label}
                  {custom ? <Text className="text-xs text-muted">{`  • مخصَّص (القالب: ${LEVEL_LABEL[base[a.id]]})`}</Text> : null}
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {([0, 1, 2] as Level[])
                    .filter((v) => v <= a.max)
                    .map((v) => (
                      <Chip key={v} label={LEVEL_LABEL[v]} selected={levels[a.id] === v} onPress={() => set(a.id, v)} />
                    ))}
                </View>
              </View>
            );
          })}
        </View>
      ))}
      <Text className="text-muted text-xs mb-3">{changed ? `${changed} مجال مخصَّص عن قالب الدور.` : "لا تخصيص: صلاحيات الدور كما هي."}</Text>
      <View className="gap-2 mb-2">
        <Button label={saveLabel} icon="checkmark" disabled={busy} loading={busy} onPress={() => onSave(diffFromTemplate(role, levels))} />
        <Button label="إعادة لقالب الدور" variant="outline" disabled={busy || !changed} onPress={() => setLevels(effectiveLevels(role, {}))} />
      </View>
    </Sheet>
  );
}
