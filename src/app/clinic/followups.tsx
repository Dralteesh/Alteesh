import type { ReactNode } from "react";
import { PatientNameLink } from "@/components/clinic/patient/PatientNameLink";
import { useOpenPatient } from "@/hooks/clinic/useOpenPatient";
import { patientMatches } from "@/lib/patients/patientSearch";
import { removeWithUndo } from "@/lib/common/undoDelete";
import { restoreAt } from "@/lib/common/undoList";
import { toast } from "@/store/ui/useToast";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { useRouter } from "expo-router";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { initial } from "@/lib/common/format";
import { activeTypes, PATIENT_TYPES } from "@/lib/patients/patientType";
import { dueFollowUps, periodLabel, RULE_TEMPLATES, type RuleTemplate } from "@/lib/patients/periodic";
import { uid } from "@/lib/common/id";
import { useExtras } from "@/store/clinic/useExtras";
import type { FollowUpRule, Patient } from "@/types";
import { Chip, Segmented } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { TYPE_META } from "@/constants/shiftTypes";
import { useRole } from "@/hooks/clinic/useRole";
import { useTheme } from "@/hooks/ui/useTheme";
import { addDays, fmtDateFull, fmtTime, todayISO } from "@/lib/common/dates";
import { appointmentsOn, recallCandidates } from "@/lib/patients/followups";
import { whatsappLink } from "@/lib/messaging/phone";
import { waPhone, waName } from "@/lib/patients/guardian";
import { useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { waText } from "@/lib/messaging/waText";
import { linkMessage, linkStatus } from "@/lib/messaging/patientLink";
import { useApptLinks } from "@/store/clinic/useApptLinks";
import { useWideTable } from "@/hooks/ui/useWideTable";
import { DueTable, RecallTable, RemindTable, RulesTable } from "@/components/clinic/tables/FollowupTables";
import { BActions, BBig, BBtn, BPill, BSub, BTile, BTileHead } from "@/components/bento/kit";

type Tab = "remind" | "recall" | "periodic";

/** تذكير مواعيد يوم معيّن واستدعاء المرضى الغائبين، برسائل واتساب جاهزة */
export default function FollowupsScreen() {
  useTheme();
  const asTable = useWideTable();
  const { can } = useRole();
  const canRules = can("clinic_patients", true);
  const canBook = can("clinic_appointments", true);
  const patients = useClinic((s) => s.patients);
  const appointments = useClinic((s) => s.appointments);
  const sessions = useClinic((s) => s.sessions);
  const updateAppointment = useClinic((s) => s.updateAppointment);
  const updatePatient = useClinic((s) => s.updatePatient);
  const clinicName = useSettings((s) => s.clinicName);
  const clinicPhone = useSettings((s) => s.clinicPhone);
  const links = useApptLinks((s) => s.links);
  const loadLinks = useApptLinks((s) => s.load);
  const createLink = useApptLinks((s) => s.create);
  useEffect(() => {
    loadLinks();
  }, [loadLinks]);

  const router = useRouter();
  const openPatient = useOpenPatient();
  /** اسم تحته خط يفتح الملف */
  const nameLink = (p: Patient | undefined, node: ReactNode) => (
    <PatientNameLink name={p?.name ?? ""} onPress={openPatient(p)}>{node}</PatientNameLink>
  );
  const plans = useClinic((s) => s.plans);
  const labOrders = useExtras((s) => s.labOrders);
  const orthoCases = useExtras((s) => s.orthoCases);
  const [tab, setTab] = useState<Tab>("periodic");
  const [pWindow, setPWindow] = useState(14);
  const [pView, setPView] = useState<"due" | "all">("due");
  const [ruleFor, setRuleFor] = useState<Patient | null>(null);
  const [rq, setRq] = useState("");
  const [customLabel, setCustomLabel] = useState("");
  const [customDays, setCustomDays] = useState("");
  const [offset, setOffset] = useState(1); // 0 اليوم، 1 غدًا، 2 بعد غد
  const [months, setMonths] = useState(6);

  const green = TYPE_META.private.hex;
  const sign = clinicName ? ` — ${clinicName}` : "";
  const date = addDays(todayISO(), offset);

  const appts = useMemo(() => appointmentsOn(appointments, date), [appointments, date]);
  const recall = useMemo(
    () => recallCandidates(patients, sessions, appointments, months),
    [patients, sessions, appointments, months],
  );
  const pat = (id: string) => patients.find((p) => p.id === id);

  const dueAll = useMemo(
    () => dueFollowUps({ patients, sessions, appointments, today: todayISO(), windowDays: pWindow }),
    [patients, sessions, appointments, pWindow],
  );
  // صف واحد لكل مريض: أول متابعة (الأهم) والباقي يُذكر نصًّا
  const due = dueAll.filter((d, i) => dueAll.findIndex((x) => x.patient.id === d.patient.id) === i);
  const moreDue = (id: string) => dueAll.filter((x) => x.patient.id === id).slice(1).map((x) => x.rule.label).join("، ");
  const allRules = useMemo(() => {
    const rows: { patient: Patient; rule: FollowUpRule }[] = [];
    for (const p of patients) for (const rule of p.followUps ?? []) rows.push({ patient: p, rule });
    return rows;
  }, [patients]);
  /** مرضى لهم نوع فعّال (تقويم/زرع/أطفال) بلا قاعدة متابعة مناسبة: اقتراح بضغطة */
  const suggestions = useMemo(() => {
    const out: { patient: Patient; tpl: RuleTemplate }[] = [];
    for (const p of patients) {
      if (p.status !== "active") continue;
      const types = activeTypes({ patient: p, plans, sessions, appointments, labOrders, orthoCases });
      for (const tpl of RULE_TEMPLATES) {
        if (!tpl.types || !tpl.types.some((t) => types.includes(t))) continue;
        if ((p.followUps ?? []).some((r) => r.label === tpl.label)) continue;
        out.push({ patient: p, tpl });
      }
    }
    return out.slice(0, 8);
  }, [patients, plans, sessions, appointments, labOrders, orthoCases]);

  const addRule = (p: Patient, label: string, everyDays: number, matchSource?: string) => {
    if (!label.trim() || !(everyDays > 0)) return toast("اكتب اسم المتابعة والمدة بالأيام.", "warn");
    const rule: FollowUpRule = { id: uid(), label: label.trim(), everyDays: Math.round(everyDays), matchSource, anchor: todayISO(), active: true };
    updatePatient(p.id, { followUps: [...(p.followUps ?? []), rule] });
    setRuleFor(null);
    setRq("");
    setCustomLabel("");
    setCustomDays("");
  };
  const patchRule = (p: Patient, id: string, patch: Partial<FollowUpRule> | null) =>
    updatePatient(p.id, { followUps: (p.followUps ?? []).flatMap((r) => (r.id !== id ? [r] : patch ? [{ ...r, ...patch }] : [])) });

  const deleteRule = (p: Patient, id: string) => {
    const list = p.followUps ?? [];
    const index = list.findIndex((r) => r.id === id);
    if (index < 0) return;
    const rule = list[index];
    removeWithUndo(
      "حُذفت القاعدة",
      () => patchRule(p, id, null),
      () => {
        const cur = useClinic.getState().patients.find((x) => x.id === p.id);
        if (cur) updatePatient(p.id, { followUps: restoreAt(cur.followUps ?? [], rule, index) });
      },
    );
  };

  const open = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      toast("تأكد من تثبيت واتساب على الهاتف.", "warn");
    }
  };

  const sendReminder = (id: string) => {
    const a = appointments.find((x) => x.id === id);
    const p = a && pat(a.patientId);
    if (!a || !p || !waPhone(p)) return;
    const text = waText("reminder", { name: waName(p), date: a.date, time: a.startTime, procedure: a.procedure, clinic: clinicName });
    updateAppointment(a.id, { remindedAt: Date.now() });
    open(whatsappLink(waPhone(p)!, text));
  };

  /** رابط للمريض: ينشئ الرابط على الخادم ثم يفتح واتساب برسالة فيها الرابط */
  const sendLink = async (id: string) => {
    const a = appointments.find((x) => x.id === id);
    const p = a && pat(a.patientId);
    if (!a || !p || !waPhone(p)) return;
    const url = await createLink(a, p, clinicName, clinicPhone);
    if (!url) return toast("تعذّر إنشاء الرابط. يلزم إنترنت وحساب مسجَّل.", "warn");
    updateAppointment(a.id, { remindedAt: Date.now() });
    open(whatsappLink(waPhone(p)!, linkMessage({ name: waName(p), clinic: clinicName, date: a.date, time: a.startTime, url })));
    loadLinks();
  };

  const sendRecall = (id: string) => {
    const p = pat(id);
    if (!p || !waPhone(p)) return;
    const text = waText("recall", { name: waName(p), clinic: clinicName });
    updatePatient(p.id, { recalledAt: Date.now() });
    open(whatsappLink(waPhone(p)!, text));
  };

  const nextUnsent = () => {
    const a = appts.find((x) => !x.remindedAt && waPhone(pat(x.patientId)));
    if (!a) return toast("لا مواعيد أخرى تنتظر التذكير.", "warn");
    sendReminder(a.id);
  };

  const pending = appts.filter((a) => !a.remindedAt && waPhone(pat(a.patientId))).length;

  return (
    <Screen
      title="التذكير والمتابعة"
      subtitle="رسائل واتساب جاهزة"
      back
      stats={[
        { label: "مستحقة", value: due.length, onPress: () => { setTab("periodic"); setPView("due"); } },
        { label: "تنتظر التذكير", value: pending, onPress: () => setTab("remind") },
        { label: "استدعاء", value: recall.length, onPress: () => setTab("recall") },
      ]}
    >
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "periodic", label: "متابعة دورية" },
          { value: "remind", label: "تذكير" },
          { value: "recall", label: "استدعاء" },
        ]}
      />

      {tab === "periodic" ? (
        <View className="mt-4">
          <View className="flex-row gap-2 mb-3">
            <Chip label="المستحقة" selected={pView === "due"} color={green} onPress={() => setPView("due")} />
            <Chip label={`كل القواعد (${allRules.length})`} selected={pView === "all"} color={green} onPress={() => setPView("all")} />
          </View>

          {pView === "due" ? (
            <View>
              <View className="flex-row gap-2 mb-3">
                <FilterPick value={pWindow} options={[7, 14, 30].map((d) => ({ v: d, l: `خلال ${d} يومًا` }))} onChange={setPWindow} />
              </View>
              {due.length === 0 ? (
                <EmptyState icon="checkmark-circle-outline" title="لا متابعات مستحقة" hint={`لا شيء خلال ${pWindow} يومًا. أضف قواعد من «كل القواعد».`} />
              ) : asTable ? (
                <DueTable
                  rows={due}
                  canBook={canBook}
                  canRules={canRules}
                  onBook={(d) => router.push({ pathname: "/clinic/appointment-form", params: { patientId: d.patient.id, procedure: d.rule.label, date: d.due > todayISO() ? d.due : todayISO() } })}
                  onWhatsapp={(d) => open(whatsappLink(waPhone(d.patient)!, `السلام عليكم ${waName(d.patient)}، حان موعد ${d.rule.label}. يسعدنا ترتيب موعد يناسبك.${sign}`))}
                  onSnooze={(d) => patchRule(d.patient, d.rule.id, { anchor: addDays(todayISO(), 7 - d.rule.everyDays) })}
                />
              ) : (
                due.map((d, i) => (
                  <BTile key={d.key} tone="appt">
                    <BTileHead tone="appt" icon="bell" label={`${d.rule.label} • ${periodLabel(d.rule.everyDays)}`} />
                    {nameLink(d.patient, <BBig tone="appt">{`${d.patient.name} ‹`}</BBig>)}
                    <BSub tone="appt">{`آخر مرة ${d.last}${d.hasUpcoming ? " • لديه موعد قادم" : ""}${moreDue(d.patient.id) ? ` • أيضًا: ${moreDue(d.patient.id)}` : ""}`}</BSub>
                    <BPill tone={d.daysLeft < 0 ? "bad" : "info"} label={d.daysLeft < 0 ? `متأخر ${-d.daysLeft} يومًا` : d.daysLeft === 0 ? "مستحق اليوم" : `بعد ${d.daysLeft} أيام`} />
                    <BActions>
                      {canBook && !d.hasUpcoming ? <BBtn label="احجز" onPress={() => router.push({ pathname: "/clinic/appointment-form", params: { patientId: d.patient.id, procedure: d.rule.label, date: d.due > todayISO() ? d.due : todayISO() } })} /> : null}
                      {waPhone(d.patient) ? <BBtn label="واتساب" variant="good" onPress={() => open(whatsappLink(waPhone(d.patient)!, `السلام عليكم ${waName(d.patient)}، حان موعد ${d.rule.label}. يسعدنا ترتيب موعد يناسبك.${sign}`))} /> : null}
                      {canRules ? <BBtn label="تأجيل أسبوع" variant="soft" onPress={() => patchRule(d.patient, d.rule.id, { anchor: addDays(todayISO(), 7 - d.rule.everyDays) })} /> : null}
                    </BActions>
                  </BTile>
                ))
              )}

              {canRules && suggestions.length ? (
                <View className="mt-2">
                  <Text w="semi" className="mb-2">
                    اقتراحات حسب نوع المريض
                  </Text>
                  {suggestions.map((x) => (
                    <View key={`${x.patient.id}:${x.tpl.label}`} className="flex-row items-center gap-3 bg-surface border border-line rounded-2xl px-3 py-2.5 mb-2">
                      <View className="flex-1">
                        {nameLink(x.patient, <Text w="semi" style={{ textDecorationLine: "underline" }}>{x.patient.name}</Text>)}
                        <Text className="text-xs text-muted">
                          {x.tpl.label} {periodLabel(x.tpl.everyDays)}
                        </Text>
                      </View>
                      <Chip label="تفعيل" icon="add" color={green} onPress={() => addRule(x.patient, x.tpl.label, x.tpl.everyDays, x.tpl.matchSource)} />
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : (
            <View>
              {canRules ? <Button label="قاعدة متابعة جديدة" icon="add" type="private" onPress={() => setRuleFor({ id: "", name: "", status: "active", teeth: {}, createdAt: 0 })} /> : null}
              <View className="mt-3">
                {allRules.length === 0 ? (
                  <EmptyState icon="repeat-outline" title="لا قواعد بعد" hint="مثال: تقويم كل 5 أسابيع، تنظيف كل 6 أشهر" />
                ) : asTable ? (
                  <RulesTable
                    rows={allRules}
                    canRules={canRules}
                    onToggle={({ patient, rule }) => patchRule(patient, rule.id, { active: !rule.active })}
                    onRemove={({ patient, rule }) => deleteRule(patient, rule.id)}
                  />
                ) : (
                  allRules.map(({ patient, rule }, i) => (
                    <BTile key={`${patient.id}:${rule.id}`} tone="appt">
                      {nameLink(patient, <BBig tone="appt" size={16}>{`${patient.name} ‹`}</BBig>)}
                      <BSub tone="appt">{`${rule.label} • ${periodLabel(rule.everyDays)}${rule.active ? "" : " • موقوفة"}`}</BSub>
                      {canRules ? (
                        <BActions>
                          <BBtn label={rule.active ? "إيقاف" : "تفعيل"} variant="soft" onPress={() => patchRule(patient, rule.id, { active: !rule.active })} />
                          <BBtn icon="trash-outline" variant="bad" flex={false} accessibilityLabel="حذف القاعدة" onPress={() => deleteRule(patient, rule.id)} />
                        </BActions>
                      ) : null}
                    </BTile>
                  ))
                )}
              </View>
            </View>
          )}
        </View>
      ) : null}

      {tab === "remind" ? (
        <View className="mt-4">
          <View className="flex-row gap-2 mb-3">
            {[
              { v: 0, l: "اليوم" },
              { v: 1, l: "غدًا" },
              { v: 2, l: "بعد غد" },
            ].map((x) => (
              <Chip key={x.v} label={x.l} selected={offset === x.v} color={green} onPress={() => setOffset(x.v)} />
            ))}
          </View>
          <Text className="text-sm text-muted mb-3">{fmtDateFull(date)}</Text>

          {appts.length > 0 ? (
            <View className="mb-3">
              <Button
                label={pending > 0 ? `إرسال التالي (${pending} متبقٍ)` : "تم تذكير الجميع"}
                icon="logo-whatsapp"
                type="private"
                disabled={pending === 0}
                onPress={nextUnsent}
              />
              <Text className="text-xs text-muted mt-1.5">
                يفتح واتساب برسالة جاهزة للمريض التالي. أرسلها ثم ارجع للتطبيق واضغط التالي.
              </Text>
            </View>
          ) : null}

          {appts.length === 0 ? (
            <EmptyState icon="calendar-outline" title="لا مواعيد مجدولة" hint="لا مواعيد بحالة «مجدول» في هذا اليوم" />
          ) : asTable ? (
            <RemindTable rows={appts} pat={pat} links={links} canBook={canBook} onReminder={sendReminder} onLink={sendLink} />
          ) : (
            appts.map((a, i) => {
              const p = pat(a.patientId);
              const st = linkStatus(links[a.id]);
const tone = "appt" as const;
return (
                  <BTile key={a.id} tone={tone}>
                    <BTileHead tone={tone} icon="calendar-clock" label={`${fmtTime(a.startTime)} • ${a.procedure}`} />
                    {nameLink(p, <BBig tone={tone}>{p ? `${p.name} ‹` : "—"}</BBig>)}
                    {!waPhone(p) ? <BPill tone="bad" label="لا رقم هاتف" /> : null}
                    {st.kind !== "none" ? (
                      <BPill
                        tone={st.kind === "confirmed" ? "good" : st.kind === "change" ? "warn" : "gray"}
                        label={st.kind === "confirmed" ? "أكّد حضوره ✓" : st.kind === "change" ? `طلب تغيير الموعد${st.detail ? `: ${st.detail}` : ""}` : st.kind === "revoked" ? "الرابط ملغى (تغيّر الموعد)" : "الرابط أُرسل، بانتظار رده"}
                      />
                    ) : null}
                    {a.remindedAt ? <BSub tone={tone} size={12}>✓ فُتحت المحادثة</BSub> : null}
                    <BActions>
                      <BBtn label="واتساب" variant="good" disabled={!waPhone(p)} onPress={() => sendReminder(a.id)} />
                      {canBook ? <BBtn label="رابط للمريض" variant="soft" disabled={!waPhone(p)} onPress={() => sendLink(a.id)} /> : null}
                    </BActions>
                  </BTile>
                );
            })
          )}
        </View>
      ) : (
        <View className="mt-4">
          <Text className="text-sm text-muted mb-2">مرضى لم يزوروا منذ:</Text>
          <View className="flex-row gap-2 mb-3">
            <FilterPick value={months} options={[3, 6, 12].map((m) => ({ v: m, l: `منذ ${m} أشهر` }))} onChange={setMonths} />
          </View>
          <Text className="text-xs text-muted mb-3">
            يظهر من له رقم هاتف ولا موعد قادم له. من راسلته يختفي 30 يومًا حتى لا تكرر الرسالة.
          </Text>

          {recall.length === 0 ? (
            <EmptyState icon="happy-outline" title="لا أحد للاستدعاء" hint="كل مرضاك زاروك مؤخرًا أو لهم موعد قادم" />
          ) : asTable ? (
            <RecallTable rows={recall} onSend={sendRecall} />
          ) : (
            recall.map((r, i) => (
              <BTile key={r.patient.id} tone="appt">
                {nameLink(r.patient, <BBig tone="appt" size={16}>{`${r.patient.name} ‹`}</BBig>)}
                <BSub tone="appt">{`آخر زيارة ${r.last} • منذ ${r.daysSince >= 60 ? `${Math.round(r.daysSince / 30)} أشهر` : `${r.daysSince} يومًا`}`}</BSub>
                <BActions>
                  <BBtn label="واتساب" variant="good" onPress={() => sendRecall(r.patient.id)} />
                </BActions>
              </BTile>
            ))
          )}
        </View>
      )}
      <Sheet visible={!!ruleFor} onClose={() => setRuleFor(null)} title="قاعدة متابعة جديدة">
        {ruleFor && !ruleFor.id ? (
          <View>
            <Field value={rq} onChangeText={setRq} placeholder="ابحث بالاسم أو الهاتف" />
            {patients
              .filter((p) => patientMatches(p, rq))
              .slice(0, 12)
              .map((p) => (
                <Pressable key={p.id} onPress={() => setRuleFor(p)} className="flex-row items-center gap-3 py-2 border-b border-line">
                  <View className="w-8 h-8 rounded-full bg-private-soft items-center justify-center">
                    <Text w="bold" className="text-private-ink">
                      {initial(p.name)}
                    </Text>
                  </View>
                  <Text w="semi">{p.name}</Text>
                </Pressable>
              ))}
          </View>
        ) : ruleFor ? (
          <View>
            <Text w="bold" className="mb-2">
              {ruleFor.name}
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-3">
              {RULE_TEMPLATES.map((t) => (
                <Chip key={t.label} label={`${t.label} ${periodLabel(t.everyDays)}`} color={green} onPress={() => addRule(ruleFor, t.label, t.everyDays, t.matchSource)} />
              ))}
            </View>
            <Text className="text-xs text-muted mb-2">أو قاعدة مخصّصة:</Text>
            <Field label="اسم المتابعة" value={customLabel} onChangeText={setCustomLabel} placeholder="مثال: فحص زرعة" />
            <Field label="كل كم يومًا" value={customDays} onChangeText={setCustomDays} keyboardType="number-pad" placeholder="مثال: 90" />
            <Button label="إضافة" icon="checkmark" type="private" onPress={() => addRule(ruleFor, customLabel, Number(customDays), customLabel.trim() || undefined)} />
            <Text className="text-xs text-muted mt-2">
              أنواع المريض الفعّالة: {activeTypes({ patient: ruleFor, plans, sessions, appointments, labOrders, orthoCases }).map((k) => PATIENT_TYPES[k].label).join("، ") || "—"}
            </Text>
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

/** المدد في قائمة «فلتر» واحدة، حتى لا تُشبه التبويبات */
function FilterPick({ value, options, onChange }: { value: number; options: { v: number; l: string }[]; onChange: (v: number) => void }) {
  const green = TYPE_META.private.hex;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Chip icon="filter" label={`فلتر: ${options.find((o) => o.v === value)?.l ?? ""}`} color={green} onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="فلتر">
        <View className="gap-2">
          {options.map((o) => (
            <Chip key={o.v} label={o.l} selected={o.v === value} color={green} onPress={() => { onChange(o.v); setOpen(false); }} />
          ))}
        </View>
      </Sheet>
    </>
  );
}
