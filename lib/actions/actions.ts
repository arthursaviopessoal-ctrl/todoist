"use server";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Project, Tag, TaskWithTags } from "@/types/database";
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

export async function createTask(formData: {
  title: string;
  description?: string;
  execution_date?: string;
  has_time?: boolean;
  project_id?: string;
  priority_level?: number;
  tag_ids?: string[];
  is_recurring?: boolean;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado" };

  const db = supabase as any;
  const baseInsert = {
    title: formData.title,
    description: formData.description ?? null,
    execution_date: formData.execution_date ?? null,
    project_id: formData.project_id ?? null,
    priority_level: formData.priority_level ?? 1,
    has_time: formData.has_time ?? false,
    is_recurring: formData.is_recurring ?? false,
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

  // Create recurring instances (next 7 weeks) if applicable
  if (formData.is_recurring && formData.execution_date) {
    for (let week = 1; week <= 7; week++) {
      const { data: recurringTask } = await db
        .from("tasks")
        .insert({
          ...baseInsert,
          execution_date: addWeeksToDateStr(formData.execution_date, week),
          recurrence_parent_id: task.id,
        })
        .select()
        .single();

      if (recurringTask && formData.tag_ids && formData.tag_ids.length > 0) {
        await db.from("task_tags").insert(
          formData.tag_ids.map((tag_id: string) => ({ task_id: recurringTask.id, tag_id }))
        );
      }
    }
  }

  revalidatePath("/dashboard", "layout");
  return { data: task };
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
  }
) {
  const supabase = await createClient();
  const db = supabase as any;

  const { error } = await db
    .from("tasks")
    .update({
      title: formData.title,
      description: formData.description ?? null,
      execution_date: formData.execution_date ?? null,
      has_time: formData.has_time ?? false,
      project_id: formData.project_id ?? null,
      priority_level: formData.priority_level ?? 1,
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
  const { error } = await db
    .from("tasks")
    .update({ is_completed: true })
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

export async function getTodayTasks(): Promise<TaskWithTags[]> {
  const supabase = await createClient();
  const db = supabase as any;
  const start = brazilDateStr();      // "YYYY-MM-DD"
  const end = brazilDateStr(1);       // "YYYY-MM-DD" (tomorrow)

  const { data: tasks } = await db
    .from("tasks")
    .select(`*, project:projects(*), task_tags(tag:tags(*))`)
    .gte("execution_date", start)
    .lt("execution_date", end)
    .eq("is_completed", false)
    .order("priority_level", { ascending: true });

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
