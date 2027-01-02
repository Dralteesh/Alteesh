import { Clr } from "@/design/ui";
import { Pressable } from "@/components/ui/Press";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { TaskItem } from "@/components/tasks/TaskItem";
import { TypeRail } from "@/components/calendar/TypeRail";
import { TaskSheet } from "@/components/tasks/TaskSheet";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { todayISO } from "@/lib/common/dates";
import { inputAlign } from "@/lib/platform/rtl";
import { usePlanner } from "@/store/personal/usePlanner";
import type { ShiftType, Task } from "@/types";

type Filter = "open" | "today" | "high" | "done";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "open", label: "المفتوحة" },
  { value: "today", label: "اليوم" },
  { value: "high", label: "عالية الأولوية" },
  { value: "done", label: "المنجزة" },
];

/**
 * قائمة المهام (داخل التقويم).
 * addSignal: يزيد مع كل طلب إضافة من الزر العائم فتُفتح نافذة إضافة مهمة.
 */
export function TasksPanel({ addSignal }: { addSignal: number }) {
  const tasks = usePlanner((s) => s.tasks);
  const addTask = usePlanner((s) => s.addTask);
  const toggleTask = usePlanner((s) => s.toggleTask);
  const clearDone = usePlanner((s) => s.clearDoneTasks);

  const [filter, setFilter] = useState<Filter>("open");
  const [typeFilter, setTypeFilter] = useState<ShiftType | "all">("all");
  const [quick, setQuick] = useState("");
  const [taskSheet, setTaskSheet] = useState<{ open: boolean; task?: Task }>({ open: false });

  const today = todayISO();

  const visible = useMemo(() => {
    const order = { high: 0, normal: 1, low: 2 } as const;
    const list = tasks.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (filter === "done") return t.done;
      if (t.done) return false;
      if (filter === "today") return t.dueDate === today || (!!t.dueDate && t.dueDate < today);
      if (filter === "high") return t.priority === "high";
      return true;
    });
    return list.sort((a, b) => order[a.priority] - order[b.priority] || b.createdAt - a.createdAt);
  }, [tasks, filter, today, typeFilter]);

  const doneCount = tasks.filter((t) => t.done).length;
  const openCount = tasks.length - doneCount;

  const submitQuick = () => {
    const t = quick.trim();
    if (!t) return;
    addTask({ title: t, dueDate: filter === "today" ? today : undefined, type: typeFilter === "all" ? undefined : typeFilter });
    setQuick("");
  };

  useEffect(() => {
    if (addSignal <= 0) return;
    setTaskSheet({ open: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addSignal]);

  return (
    <View>
      {(
        <View className="mt-4">
          {/* إضافة سريعة */}
          <View className="flex-row items-center gap-2 bg-surface border border-line rounded-2xl px-3 mb-3">
            <Ionicons name="add-circle-outline" size={22} color={Clr.mute} />
            <TextInput
              value={quick}
              onChangeText={setQuick}
              onSubmitEditing={submitQuick}
              returnKeyType="done"
              placeholder="أضف مهمة سريعة ثم اضغط إدخال"
              placeholderTextColor={Clr.faint}
              style={{
                flex: 1,
                fontFamily: "Cairo_400Regular",
                fontSize: 15,
                paddingVertical: 12,
                textAlign: inputAlign(),
                color: Clr.ink,
              }}
            />
            {quick.trim() ? (
              <Pressable onPress={submitQuick} hitSlop={8} accessibilityLabel="رفع">
                <Ionicons name="arrow-up-circle" size={28} color={Clr.ink} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} className="mb-3">
            <View className="flex-row gap-2">
              {FILTERS.map((f) => (
                <Chip key={f.value} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />
              ))}
            </View>
          </ScrollView>

          <View className="flex-row gap-3">
          <View className="flex-1">
          {visible.length === 0 ? (
            <EmptyState
              icon="checkmark-done-outline"
              title={filter === "done" ? "لا مهام منجزة بعد" : "لا توجد مهام هنا"}
              hint="اكتب مهمة في الحقل أعلاه أو اضغط +"
            />
          ) : (
            visible.map((t) => (
              <TaskItem
                key={t.id}
                task={t}
                onToggle={() => toggleTask(t.id)}
                onPress={() => setTaskSheet({ open: true, task: t })}
              />
            ))
          )}

          </View>
          <TypeRail value={typeFilter} onChange={setTypeFilter} />
          </View>

          {filter === "done" && doneCount > 0 ? (
            <Text w="semi" className="text-danger text-center mt-2" onPress={clearDone}>
              مسح كل المنجزة
            </Text>
          ) : null}
        </View>
      )}

      <TaskSheet visible={taskSheet.open} task={taskSheet.task} onClose={() => setTaskSheet({ open: false })} />
    </View>
  );
}
