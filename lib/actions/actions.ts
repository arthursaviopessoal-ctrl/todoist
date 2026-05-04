"use server";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Project, Tag, TaskWithTags, Goal, GoalWithTasks, HabitWithLogs, ListWithItems } from "@/types/database";
import { fetchCalendarEvents, hasGoogleConnection } from "@/lib/google-calendar";
import type { GoogleCalendarEvent } from "@/lib/google-calendar-utils";

// ─── Timezone ────────────────────────────────────────────────────────────────

/** Returns today's date string in Brazil (America/Sao_Paulo) as "YYYY-MM-DD" */
function brazilDateStr(offsetDays = 0): string {
  const d = new Date();
  if (offsetDays) d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export async function signUp(email: string, password: string) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password });
  if (error) return { error: error.message };
  return { success: true };
}

export async function signIn(email: string, password: string) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  return { success: true };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
}

// ─── Projects ────────────────────────────────────────────────────────────────

export async function createProject(name: string, color: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado" };

  const db = supabase as any;
  const { data, error } = await db
    .from("projects")
    .insert({ name, color, user_id: user.id })
    .select()
    .single();

  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { data: data as Project };
}

export async function updateProject(id: string, name: string, color: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { data, error } = await db
    .from("projects")
    .update({ name, color })
    .eq("id", id)
    .select()
    .single();

  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { data: data as Project };
}

export async function deleteProject(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("projects").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function getProjects(): Promise<Project[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data } = await db
    .from("projects")
    .select("*")
    .order("created_at", { ascending: true });
  return (data ?? []) as Project[];
}

// ─── Tags ─────────────────────────────────────────────────────────────────────

export async function createTag(name: string, color: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado" };

  const db = supabase as any;
  const { data, error } = await db
    .from("tags")
    .insert({ name, color, user_id: user.id })
    .select()
    .single();

  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { data: data as Tag };
}

export async function deleteTag(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("tags").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function getTags(): Promise<Tag[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data } = await db
    .from("tags")
    .select("*")
    .order("created_at", { ascending: true });
  return (data ?? []) as Tag[];
}

// ─── Tasks ────────────────────────────────────────────────────────────────────

/**
 * Normalizes execution_date before saving.
 * If has_time is false, strips the time part so the value is always "YYYY-MM-DD".
 * This prevents tasks without a time showing up as overdue or polluting the agenda.
 */
function normalizeExecutionDate(date: string | undefined, hasTime: boolean): string | undefined {
  if (!date) return undefined;
  if (!hasTime) return date.slice(0, 10); // strip any T00:00 that may have crept in
  return date;
}

/** Adds N weeks to a date string like "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM" */
function addWeeksToDateStr(dateStr: string, weeks: number): string {
  const hasTime = dateStr.includes("T");
  const basePart = hasTime ? dateStr.split("T")[0] : dateStr;
  const timePart = hasTime ? dateStr.split("T")[1] : null;
  const [y, m, d] = basePart.split("-").map(Number);
  const dt = new Date(y, m - 1, d + weeks * 7);
  const pad = (n: number) => String(n).padStart(2, "0");
  const newDate = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  return timePart ? `${newDate}T${timePart}` : newDate;
}

function addMonthsToDateStr(dateStr: string, months: number): string {
  const hasTime = dateStr.includes("T");
  const basePart = hasTime ? dateStr.split("T")[0] : dateStr;
  const timePart = hasTime ? dateStr.split("T")[1] : null;
  const [y, m, d] = basePart.split("-").map(Number);
  const dt = new Date(y, m - 1 + months, d);
  const pad = (n: number) => String(n).padStart(2, "0");
  const newDate = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  return timePart ? `${newDate}T${timePart}` : newDate;
}

function addDaysToDateStr(dateStr: string, days: number): string {
  const hasTime = dateStr.includes("T");
  const basePart = hasTime ? dateStr.split("T")[0] : dateStr;
  const timePart = hasTime ? dateStr.split("T")[1] : null;
  const [y, m, d] = basePart.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  const newDate = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  return timePart ? `${newDate}T${timePart}` : newDate;
}

export async function createTask(formData: {
  title: string;
  description?: string;
  execution_date?: string;
  has_time?: boolean;
  project_id?: string;
  priority_level?: number;
  tag_ids?: string[];
  is_recurring?: boolean;
  recurrence_type?: "daily" | "weekly" | "monthly";
  energy_level?: "high" | "medium" | "low" | null;
  is_long_task?: boolean;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado" };

  const db = supabase as any;
  const hasTime = formData.has_time ?? false;
  const baseInsert = {
    title: formData.title,
    description: formData.description ?? null,
    execution_date: normalizeExecutionDate(formData.execution_date, hasTime) ?? null,
    project_id: formData.project_id ?? null,
    priority_level: formData.priority_level ?? 1,
    has_time: hasTime,
    is_recurring: formData.is_recurring ?? false,
    recurrence_type: formData.is_recurring ? (formData.recurrence_type ?? null) : null,
    energy_level: formData.energy_level ?? null,
    is_long_task: formData.is_long_task ?? false,
    user_id: user.id,
  };

  const { data: task, error } = await db
    .from("tasks")
    .insert(baseInsert)
    .select()
    .single();

  if (error) return { error: error.message };

  if (formData.tag_ids && formData.tag_ids.length > 0) {
    await db.from("task_tags").insert(
      formData.tag_ids.map((tag_id: string) => ({ task_id: task.id, tag_id }))
    );
  }

  revalidatePath("/dashboard", "layout");
  return { data: task };
}

export async function startTask(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const today = brazilDateStr();
  const { error } = await db
    .from("tasks")
    .update({ is_in_progress: true, started_at: today })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function stopTask(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db
    .from("tasks")
    .update({ is_in_progress: false, started_at: null })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function updateTask(
  id: string,
  formData: {
    title: string;
    description?: string;
    execution_date?: string;
    has_time?: boolean;
    project_id?: string;
    priority_level?: number;
    tag_ids?: string[];
    energy_level?: "high" | "medium" | "low" | null;
    is_long_task?: boolean;
  }
) {
  const supabase = await createClient();
  const db = supabase as any;

  const hasTime = formData.has_time ?? false;
  const { error } = await db
    .from("tasks")
    .update({
      title: formData.title,
      description: formData.description ?? null,
      execution_date: normalizeExecutionDate(formData.execution_date, hasTime) ?? null,
      has_time: hasTime,
      project_id: formData.project_id ?? null,
      priority_level: formData.priority_level ?? 1,
      energy_level: formData.energy_level ?? null,
      is_long_task: formData.is_long_task ?? false,
    })
    .eq("id", id);

  if (error) return { error: error.message };

  // Replace tags
  await db.from("task_tags").delete().eq("task_id", id);
  if (formData.tag_ids && formData.tag_ids.length > 0) {
    await db.from("task_tags").insert(
      formData.tag_ids.map((tag_id: string) => ({ task_id: id, tag_id }))
    );
  }

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function completeTask(id: string) {
  const supabase = await createClient();
  const db = supabase as any;

  // Fetch task to check if recurring
  const { data: task } = await db.from("tasks").select("is_recurring,recurrence_type,execution_date").eq("id", id).single();

  if (task?.is_recurring && task.recurrence_type && task.execution_date) {
    const base = task.execution_date as string;
    let nextDate: string;
    if (task.recurrence_type === "daily") nextDate = addDaysToDateStr(base, 1);
    else if (task.recurrence_type === "weekly") nextDate = addWeeksToDateStr(base, 1);
    else nextDate = addMonthsToDateStr(base, 1);

    const { error } = await db.from("tasks").update({ execution_date: nextDate }).eq("id", id);
    if (error) return { error: error.message };
    revalidatePath("/dashboard", "layout");
    return { success: true };
  }

  const { error } = await db
    .from("tasks")
    .update({ is_completed: true, is_in_progress: false })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function uncompleteTask(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db
    .from("tasks")
    .update({ is_completed: false })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function deleteTask(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("tasks").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function updateTaskDate(id: string, execution_date: string | null) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db
    .from("tasks")
    .update({ execution_date })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function getOverdueTasks(): Promise<TaskWithTags[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const today = brazilDateStr();

  const { data: tasks } = await db
    .from("tasks")
    .select(`*, project:projects(*), task_tags(tag:tags(*))`)
    .lt("execution_date", today)
    .eq("is_completed", false)
    .order("execution_date", { ascending: true });

  return (tasks ?? []).map((t: any) => ({
    ...t,
    tags: (t.task_tags ?? []).map((tt: any) => tt.tag),
  })) as TaskWithTags[];
}

export async function getTodayTasks(): Promise<TaskWithTags[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const end = brazilDateStr(1); // "YYYY-MM-DD" (tomorrow)

  // Fetch: overdue + today + no-date + in-progress (regardless of date)
  const { data: tasks } = await db
    .from("tasks")
    .select(`*, project:projects(*), task_tags(tag:tags(*))`)
    .or(`execution_date.is.null,execution_date.lt.${end},is_in_progress.eq.true`)
    .eq("is_completed", false)
    .order("execution_date", { ascending: true, nullsFirst: false });

  return (tasks ?? []).map((t: any) => ({
    ...t,
    tags: (t.task_tags ?? []).map((tt: any) => tt.tag),
  })) as TaskWithTags[];
}

export async function getWeekTasks(): Promise<TaskWithTags[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const start = brazilDateStr();      // "YYYY-MM-DD"
  const end = brazilDateStr(7);       // 7 days ahead

  const { data: tasks } = await db
    .from("tasks")
    .select(`*, project:projects(*), task_tags(tag:tags(*))`)
    .gte("execution_date", start)
    .lt("execution_date", end)
    .order("execution_date", { ascending: true });

  return (tasks ?? []).map((t: any) => ({
    ...t,
    tags: (t.task_tags ?? []).map((tt: any) => tt.tag),
  })) as TaskWithTags[];
}

// ─── Inbox ────────────────────────────────────────────────────────────────────

/** Inbox tasks: no execution_date and not completed */
export async function getInboxTasks(): Promise<TaskWithTags[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data: tasks } = await db
    .from("tasks")
    .select(`*, project:projects(*), task_tags(tag:tags(*))`)
    .is("execution_date", null)
    .eq("is_completed", false)
    .order("created_at", { ascending: false });

  return (tasks ?? []).map((t: any) => ({
    ...t,
    tags: (t.task_tags ?? []).map((tt: any) => tt.tag),
  })) as TaskWithTags[];
}

// ─── Tasks by Tag ─────────────────────────────────────────────────────────────

export async function getTasksByTag(tagId: string): Promise<TaskWithTags[]> {
  const supabase = await createClient();
  const db = supabase as any;

  // Get task IDs that have this tag
  const { data: taskTagRows } = await db
    .from("task_tags")
    .select("task_id")
    .eq("tag_id", tagId);

  const taskIds = (taskTagRows ?? []).map((r: any) => r.task_id);
  if (taskIds.length === 0) return [];

  const { data: tasks } = await db
    .from("tasks")
    .select(`*, project:projects(*), task_tags(tag:tags(*))`)
    .in("id", taskIds)
    .order("execution_date", { ascending: true });

  return (tasks ?? []).map((t: any) => ({
    ...t,
    tags: (t.task_tags ?? []).map((tt: any) => tt.tag),
  })) as TaskWithTags[];
}

// ─── Tasks by Project ─────────────────────────────────────────────────────────

export async function getTasksByProject(projectId: string): Promise<TaskWithTags[]> {
  const supabase = await createClient();
  const db = supabase as any;

  const { data: tasks } = await db
    .from("tasks")
    .select(`*, project:projects(*), task_tags(tag:tags(*))`)
    .eq("project_id", projectId)
    .order("execution_date", { ascending: true });

  return (tasks ?? []).map((t: any) => ({
    ...t,
    tags: (t.task_tags ?? []).map((tt: any) => tt.tag),
  })) as TaskWithTags[];
}

export async function getProjectById(projectId: string): Promise<Project | null> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data } = await db.from("projects").select("*").eq("id", projectId).single();
  return data as Project | null;
}

export async function getTagById(tagId: string): Promise<import("@/types/database").Tag | null> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data } = await db.from("tags").select("*").eq("id", tagId).single();
  return data;
}

// ─── Analytics ───────────────────────────────────────────────────────────────

export async function getAnalyticsData() {
  const supabase = await createClient();
  const db = supabase as any;

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d;
  });

  const start = new Date(days[0].getFullYear(), days[0].getMonth(), days[0].getDate()).toISOString();
  const end = new Date().toISOString();

  const { data: tasks } = await db
    .from("tasks")
    .select("*")
    .gte("execution_date", start)
    .lte("execution_date", end);

  const dailyData = days.map((day) => {
    const label = day.toLocaleDateString("pt-BR", { weekday: "short" });
    const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate()).toISOString();
    const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).toISOString();
    const dayTasks = (tasks ?? []).filter(
      (t: any) => t.execution_date && t.execution_date >= dayStart && t.execution_date < dayEnd
    );
    return {
      label,
      total: dayTasks.length,
      completed: dayTasks.filter((t: any) => t.is_completed).length,
    };
  });

  const allTasks = tasks ?? [];
  const priorityBreakdown = [1, 2, 3, 4].map((p) => ({
    priority: `P${p}`,
    count: (allTasks as any[]).filter((t: any) => t.priority_level === p).length,
  }));

  return { dailyData, priorityBreakdown };
}

// ─── Agenda (Google Calendar) ─────────────────────────────────────────────────

export async function getAgendaData(weekStartISO: string): Promise<{
  isConnected: boolean;
  events: GoogleCalendarEvent[];
  tasks: TaskWithTags[];
}> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { isConnected: false, events: [], tasks: [] };

  const weekStart = new Date(weekStartISO);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const [isConnected, tasks] = await Promise.all([
    hasGoogleConnection(user.id),
    (async () => {
      const db = supabase as any;
      const { data } = await db
        .from("tasks")
        .select(`*, project:projects(*), task_tags(tag:tags(*))`)
        .gte("execution_date", weekStart.toISOString())
        .lt("execution_date", weekEnd.toISOString())
        .order("execution_date", { ascending: true });
      return ((data ?? []).map((t: any) => ({
        ...t,
        tags: (t.task_tags ?? []).map((tt: any) => tt.tag),
      }))) as TaskWithTags[];
    })(),
  ]);

  const events = isConnected
    ? await fetchCalendarEvents(user.id, weekStart.toISOString(), weekEnd.toISOString())
    : [];

  return { isConnected, events, tasks };
}

export async function disconnectGoogle() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await (supabase as any).from("google_tokens").delete().eq("user_id", user.id);
  revalidatePath("/agenda");
}

// ─── Goals ────────────────────────────────────────────────────────────────────

export async function getGoals(): Promise<GoalWithTasks[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data: goals } = await db
    .from("goals")
    .select(`*, goal_tasks(task:tasks(*, project:projects(*), task_tags(tag:tags(*))))`)
    .order("is_priority", { ascending: false })
    .order("created_at", { ascending: false });

  return (goals ?? []).map((g: any) => ({
    ...g,
    tasks: (g.goal_tasks ?? [])
      .map((gt: any) => gt.task)
      .filter(Boolean)
      .map((t: any) => ({ ...t, tags: (t.task_tags ?? []).map((tt: any) => tt.tag) })),
  })) as GoalWithTasks[];
}

export async function getGoalById(id: string): Promise<GoalWithTasks | null> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data: goal } = await db
    .from("goals")
    .select(`*, goal_tasks(task:tasks(*, project:projects(*), task_tags(tag:tags(*))))`)
    .eq("id", id)
    .single();

  if (!goal) return null;
  return {
    ...goal,
    tasks: (goal.goal_tasks ?? [])
      .map((gt: any) => gt.task)
      .filter(Boolean)
      .map((t: any) => ({ ...t, tags: (t.task_tags ?? []).map((tt: any) => tt.tag) })),
  } as GoalWithTasks;
}

export async function createGoal(formData: {
  title: string;
  description?: string;
  deadline?: string;
  is_priority?: boolean;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado" };

  const db = supabase as any;
  const { data, error } = await db
    .from("goals")
    .insert({
      title: formData.title,
      description: formData.description ?? null,
      deadline: formData.deadline ?? null,
      is_priority: formData.is_priority ?? false,
      user_id: user.id,
    })
    .select()
    .single();

  if (error) return { error: error.message };
  revalidatePath("/metas");
  return { data };
}

export async function updateGoal(
  id: string,
  formData: {
    title: string;
    description?: string;
    deadline?: string;
    status?: "active" | "completed" | "abandoned";
    is_priority?: boolean;
  }
) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db
    .from("goals")
    .update({
      title: formData.title,
      description: formData.description ?? null,
      deadline: formData.deadline ?? null,
      status: formData.status ?? "active",
      is_priority: formData.is_priority ?? false,
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/metas");
  revalidatePath(`/metas/${id}`);
  return { success: true };
}

export async function deleteGoal(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("goals").delete().eq("id", id);
  revalidatePath("/metas");
  return { success: true };
}

export async function linkTaskToGoal(goalId: string, taskId: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("goal_tasks").upsert({ goal_id: goalId, task_id: taskId });
  revalidatePath(`/metas/${goalId}`);
  return { success: true };
}

export async function unlinkTaskFromGoal(goalId: string, taskId: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("goal_tasks").delete().eq("goal_id", goalId).eq("task_id", taskId);
  revalidatePath(`/metas/${goalId}`);
  return { success: true };
}

// ─── Habits ───────────────────────────────────────────────────────────────────

export async function getHabits(): Promise<HabitWithLogs[]> {
  const supabase = await createClient();
  const db = supabase as any;

  // Fetch all logs for the current year so weekly grid and monthly counts are always accurate
  const yearStart = brazilDateStr().slice(0, 4) + "-01-01";

  const { data: habits } = await db
    .from("habits")
    .select(`*, habit_logs(*)`)
    .gte("habit_logs.logged_date", yearStart)
    .order("created_at", { ascending: true });

  return (habits ?? []).map((h: any) => ({
    ...h,
    logs: h.habit_logs ?? [],
  })) as HabitWithLogs[];
}

export async function createHabit(formData: {
  title: string;
  target_days_per_week: number;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado" };

  const db = supabase as any;
  const { data, error } = await db
    .from("habits")
    .insert({
      title: formData.title,
      target_days_per_week: formData.target_days_per_week,
      user_id: user.id,
    })
    .select()
    .single();

  if (error) return { error: error.message };
  revalidatePath("/habitos");
  return { data };
}

export async function updateHabit(id: string, formData: {
  title: string;
  target_days_per_week: number;
}) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db
    .from("habits")
    .update({ title: formData.title, target_days_per_week: formData.target_days_per_week })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/habitos");
  return { success: true };
}

export async function deleteHabit(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("habits").delete().eq("id", id);
  revalidatePath("/habitos");
  return { success: true };
}

export async function logHabit(habitId: string, date: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("habit_logs").upsert({ habit_id: habitId, logged_date: date });
  revalidatePath("/habitos");
  return { success: true };
}

export async function unlogHabit(habitId: string, date: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("habit_logs").delete().eq("habit_id", habitId).eq("logged_date", date);
  revalidatePath("/habitos");
  return { success: true };
}

// ─── Lists ────────────────────────────────────────────────────────────────────

export async function getLists(): Promise<ListWithItems[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const { data } = await db
    .from("lists")
    .select("*, list_items(*)")
    .order("created_at", { ascending: true })
    .order("created_at", { ascending: true, referencedTable: "list_items" });
  return (data ?? []).map((l: any) => ({ ...l, items: l.list_items ?? [] })) as ListWithItems[];
}

export async function createList(name: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado" };
  const db = supabase as any;
  const { data, error } = await db.from("lists").insert({ name, user_id: user.id }).select().single();
  if (error) return { error: error.message };
  revalidatePath("/listas");
  return { data };
}

export async function updateList(id: string, name: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("lists").update({ name }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/listas");
  return { success: true };
}

export async function deleteList(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("lists").delete().eq("id", id);
  revalidatePath("/listas");
  return { success: true };
}

export async function addListItem(listId: string, text: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { data, error } = await db
    .from("list_items")
    .insert({ list_id: listId, text })
    .select()
    .single();
  if (error) return { error: error.message };
  revalidatePath("/listas");
  return { data };
}

export async function toggleListItem(id: string, is_checked: boolean) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("list_items").update({ is_checked }).eq("id", id);
  revalidatePath("/listas");
  return { success: true };
}

export async function updateListItem(id: string, text: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("list_items").update({ text }).eq("id", id);
  revalidatePath("/listas");
  return { success: true };
}

export async function deleteListItem(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  await db.from("list_items").delete().eq("id", id);
  revalidatePath("/listas");
  return { success: true };
}
