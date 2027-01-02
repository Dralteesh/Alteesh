import { useOpenPatient } from "@/hooks/clinic/useOpenPatient";
import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { useTheme } from "@/hooks/ui/useTheme";
import { useHideMoney } from "@/lib/security/privacy";
import { patientPlanFinance } from "@/lib/money/planFinance";
import { PlanWizard } from "@/components/clinic/plan/PlanWizard";
import { EditMoneySheet, type MoneyTarget } from "@/components/clinic/money/EditMoneySheet";
import { patientBalance, useClinic } from "@/store/clinic/useClinic";
import { useSettings } from "@/store/settings/useSettings";
import { useRole, withAccess } from "@/hooks/clinic/useRole";
import { PlanSummaryCard } from "@/components/clinic/plan/PlanSummaryCard";
import { PlanCard } from "@/components/clinic/plan/PlanCard";
import { NewPlanSheet } from "@/components/clinic/plan/NewPlanSheet";
import { ItemSheet } from "@/components/clinic/plan/ItemSheet";
import { DoneSheet } from "@/components/clinic/plan/DoneSheet";
import { PlanPaySheet } from "@/components/clinic/plan/PlanPaySheet";
import { PackageSheet } from "@/components/clinic/plan/PackageSheet";
import { SaveTemplateSheet } from "@/components/clinic/plan/SaveTemplateSheet";
import { ApplyTemplateSheet } from "@/components/clinic/plan/ApplyTemplateSheet";
import { DiscountSheet } from "@/components/clinic/plan/DiscountSheet";
import { ExpenseSheet } from "@/components/clinic/plan/ExpenseSheet";
import { CostEditSheet } from "@/components/clinic/plan/CostEditSheet";
import type { CostEdit } from "@/components/clinic/plan/types";
import { View } from "react-native";
import { BBtn, BEmpty } from "@/components/bento/kit";

/** خطط علاج المريض: بنود مرتبة بتكلفة، وإنجاز البند يضيف جلسة لحساب المريض (الشاشة تحمل الحالة فقط) */
function PlanScreen() {
  const [moreFor, setMoreFor] = useState<string | null>(null);
  const { can } = useRole();
  const canPlan = can("clinic_treatment_plans", true);
  const canExp = can("clinic_expenses", true);
  useHideMoney();
  useTheme();
  const { patientId, itemId } = useLocalSearchParams<{ patientId: string; itemId?: string }>();
  const currency = useSettings((s) => s.currency);
  const patient = useClinic((s) => s.patients.find((p) => p.id === patientId));
  const openPatient = useOpenPatient();
  const allPlans = useClinic((s) => s.plans);
  // القادم من المخبر: خطة البند المطلوب أولًا
  const hasItem = (p: (typeof allPlans)[number]) => Number(p.items.some((i) => i.id === itemId));
  const plans = allPlans.filter((p) => p.patientId === patientId).sort((a, b) => hasItem(b) - hasItem(a));
  const sessions = useClinic((s) => s.sessions);
  const payments = useClinic((s) => s.payments);
  const expenses = useClinic((s) => s.expenses);

  // أي نافذة مفتوحة وعلى أي خطة/بند (كل نافذة تملك حالة نموذجها)
  const [payFor, setPayFor] = useState<string | null>(null);
  const [editMoney, setEditMoney] = useState<MoneyTarget>(null);
  const [pkgFor, setPkgFor] = useState<string | null>(null);
  const [tplFor, setTplFor] = useState<string | null>(null);
  const [applyTplOpen, setApplyTplOpen] = useState(false);
  const [costEdit, setCostEdit] = useState<CostEdit | null>(null);
  const [discFor, setDiscFor] = useState<string | null>(null);
  const [expFor, setExpFor] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [itemFor, setItemFor] = useState<string | null>(null);
  const [doneFor, setDoneFor] = useState<{ planId: string; itemId: string } | null>(null);

  if (!patient) {
    return (
      <Screen title="خطة العلاج" back>
        <Text>المريض غير موجود.</Text>
      </Screen>
    );
  }

  const bal = patientBalance(patient.id, sessions, payments);
  const fin = patientPlanFinance(allPlans, payments, expenses, patient.id);
  const finOf = new Map(fin.plans.map((f) => [f.plan.id, f]));
  const plansTotal = fin.plans.reduce((a, f) => a + f.net, 0);

  return (
    <Screen
      title="خطط العلاج"
      subtitle={patient.name}
      onSubtitlePress={openPatient(patient)}
      back
      stats={[{ label: "الخطط", value: plans.length }, { label: "البنود المنجزة", value: `${plans.reduce((a, p) => a + p.items.filter((i) => i.done).length, 0)}/${plans.reduce((a, p) => a + p.items.length, 0)}` }]}
      cta={canPlan ? { label: "خطة جديدة", onPress: () => setNewOpen(true), icon: "add" } : undefined}
    >
      <PlanSummaryCard patient={patient} bal={bal} fin={fin} plansTotal={plansTotal} currency={currency} />
      <View className="mt-3">
        {plans.length === 0 ? (
          (
            <BEmpty icon="clipboard-alert" title="لا خطط" hint="أنشئ خطة وأضف بنودها بتكلفتها التقديرية" />
          )
        ) : (
          plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              focusItemId={itemId}
              f={finOf.get(plan.id)}
              patient={patient}
              currency={currency}
              canPlan={canPlan}
              canExp={canExp}
              expanded={moreFor === plan.id}
              onToggleMore={() => setMoreFor(moreFor === plan.id ? null : plan.id)}
              onPay={() => setPayFor(plan.id)}
              onDiscount={() => setDiscFor(plan.id)}
              onExpense={() => setExpFor(plan.id)}
              onPackage={() => setPkgFor(plan.id)}
              onSaveTemplate={() => setTplFor(plan.id)}
              onAddItem={() => setItemFor(plan.id)}
              onDone={(planId, itemId) => setDoneFor({ planId, itemId })}
              onEditCost={setCostEdit}
              onEditMoney={setEditMoney}
            />
          ))
        )}
      </View>

      {canPlan ? (
        <CollapsibleSection title="المزيد" summary="خطة لبية بالأسئلة • خطة من قالب">
          <View style={{ gap: 8 }}>
            <BBtn label="خطة معالجة لبية بالأسئلة" icon="pulse-outline" variant="soft" flex={false} onPress={() => setWizardOpen(true)} />
            <BBtn label="خطة من قالب" icon="bookmark-outline" variant="soft" flex={false} onPress={() => setApplyTplOpen(true)} />
          </View>
        </CollapsibleSection>
      ) : null}

      <NewPlanSheet
        visible={newOpen}
        patientId={patient.id}
        onClose={() => setNewOpen(false)}
        onCreated={(id) => {
          setNewOpen(false);
          setItemFor(id);
        }}
      />
      <ItemSheet planId={itemFor} patient={patient} onClose={() => setItemFor(null)} />
      <DoneSheet target={doneFor} onClose={() => setDoneFor(null)} />
      <EditMoneySheet target={editMoney} onClose={() => setEditMoney(null)} />
      <PlanPaySheet planId={payFor} patientId={patient.id} onClose={() => setPayFor(null)} />
      <PackageSheet planId={pkgFor} patientId={patient.id} onClose={() => setPkgFor(null)} />
      <SaveTemplateSheet plan={plans.find((p) => p.id === tplFor) ?? null} onClose={() => setTplFor(null)} />
      <ApplyTemplateSheet visible={applyTplOpen} patient={patient} onClose={() => setApplyTplOpen(false)} />
      <DiscountSheet planId={discFor} onClose={() => setDiscFor(null)} />
      <ExpenseSheet planId={expFor} onClose={() => setExpFor(null)} />
      <CostEditSheet costEdit={costEdit} setCostEdit={setCostEdit} />
      <PlanWizard visible={wizardOpen} patientId={patient.id} onClose={() => setWizardOpen(false)} />
    </Screen>
  );
}

export default withAccess(PlanScreen, "clinic_treatment_plans");
