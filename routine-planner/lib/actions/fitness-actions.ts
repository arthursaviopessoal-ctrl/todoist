"use server";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { WorkoutDayWithExercises, DietDayWithMeals, MealType } from "@/types/fitness";

// ─── Workout ──────────────────────────────────────────────────────────────────

export async function getWorkoutWeek(): Promise<WorkoutDayWithExercises[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const db = supabase as any;

  const { data: days } = await db
    .from("workout_days")
    .select("*")
    .eq("user_id", user.id)
    .order("day_of_week");

  if (!days?.length) return [];

  const dayIds = days.map((d: any) => d.id);
  const { data: exercises } = await db
    .from("exercises")
    .select("*")
    .in("workout_day_id", dayIds)
    .order("position");

  return days.map((day: any) => ({
    ...day,
    exercises: (exercises ?? []).filter((e: any) => e.workout_day_id === day.id),
  })) as WorkoutDayWithExercises[];
}

export async function addExerciseToDay(
  dayOfWeek: number,
  data: { name: string; sets: number; reps: string; exercise_type: string; reference_url?: string }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado" };
  const db = supabase as any;

  let { data: day } = await db
    .from("workout_days")
    .select("id")
    .eq("user_id", user.id)
    .eq("day_of_week", dayOfWeek)
    .single();

  if (!day) {
    const { data: newDay, error } = await db
      .from("workout_days")
      .insert({ user_id: user.id, day_of_week: dayOfWeek })
      .select()
      .single();
    if (error) return { error: error.message };
    day = newDay;
  }

  const { data: lastEx } = await db
    .from("exercises")
    .select("position")
    .eq("workout_day_id", day.id)
    .order("position", { ascending: false })
    .limit(1)
    .single();

  const position = lastEx ? lastEx.position + 1 : 0;

  const { error } = await db.from("exercises").insert({
    workout_day_id: day.id,
    user_id: user.id,
    name: data.name,
    sets: data.sets,
    reps: data.reps,
    exercise_type: data.exercise_type,
    reference_url: data.reference_url ?? null,
    position,
  });

  if (error) return { error: error.message };
  revalidatePath("/fitness/treino");
  return { success: true };
}

export async function updateExercise(
  id: string,
  data: { name: string; sets: number; reps: string; exercise_type: string; reference_url?: string }
) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db
    .from("exercises")
    .update({
      name: data.name,
      sets: data.sets,
      reps: data.reps,
      exercise_type: data.exercise_type,
      reference_url: data.reference_url ?? null,
    })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/fitness/treino");
  return { success: true };
}

export async function deleteExercise(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("exercises").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/fitness/treino");
  return { success: true };
}

// ─── Diet ─────────────────────────────────────────────────────────────────────

export async function getDietWeek(): Promise<DietDayWithMeals[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const db = supabase as any;

  const { data: days } = await db
    .from("diet_days")
    .select("*")
    .eq("user_id", user.id)
    .order("day_of_week");

  if (!days?.length) return [];

  const dayIds = days.map((d: any) => d.id);
  const { data: items } = await db
    .from("meal_items")
    .select("*")
    .in("diet_day_id", dayIds)
    .order("position");

  const itemIds = (items ?? []).map((i: any) => i.id);
  let substitutes: any[] = [];
  if (itemIds.length > 0) {
    const { data: subs } = await db
      .from("meal_item_substitutes")
      .select("*")
      .in("meal_item_id", itemIds);
    substitutes = subs ?? [];
  }

  const itemsWithSubs = (items ?? []).map((item: any) => ({
    ...item,
    substitutes: substitutes.filter((s: any) => s.meal_item_id === item.id),
  }));

  return days.map((day: any) => ({
    ...day,
    items: itemsWithSubs.filter((i: any) => i.diet_day_id === day.id),
  })) as DietDayWithMeals[];
}

export async function addMealItem(
  dayOfWeek: number,
  mealType: MealType,
  data: { name: string; grams?: number; measurement?: string }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado" };
  const db = supabase as any;

  let { data: day } = await db
    .from("diet_days")
    .select("id")
    .eq("user_id", user.id)
    .eq("day_of_week", dayOfWeek)
    .single();

  if (!day) {
    const { data: newDay, error } = await db
      .from("diet_days")
      .insert({ user_id: user.id, day_of_week: dayOfWeek })
      .select()
      .single();
    if (error) return { error: error.message };
    day = newDay;
  }

  const { data: lastItem } = await db
    .from("meal_items")
    .select("position")
    .eq("diet_day_id", day.id)
    .eq("meal_type", mealType)
    .order("position", { ascending: false })
    .limit(1)
    .single();

  const position = lastItem ? lastItem.position + 1 : 0;

  const { error } = await db.from("meal_items").insert({
    diet_day_id: day.id,
    user_id: user.id,
    meal_type: mealType,
    name: data.name,
    grams: data.grams ?? null,
    measurement: data.measurement ?? "g",
    position,
  });

  if (error) return { error: error.message };
  revalidatePath("/fitness/dieta");
  return { success: true };
}

export async function updateMealItem(
  id: string,
  data: { name: string; grams?: number; measurement?: string }
) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db
    .from("meal_items")
    .update({ name: data.name, grams: data.grams ?? null, measurement: data.measurement ?? "g" })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/fitness/dieta");
  return { success: true };
}

export async function deleteMealItem(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("meal_items").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/fitness/dieta");
  return { success: true };
}

export async function addSubstitute(
  mealItemId: string,
  data: { name: string; grams?: number }
) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("meal_item_substitutes").insert({
    meal_item_id: mealItemId,
    name: data.name,
    grams: data.grams ?? null,
  });
  if (error) return { error: error.message };
  revalidatePath("/fitness/dieta");
  return { success: true };
}

export async function copyDietFromSunday(targetDow: number) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autorizado" };
  const db = supabase as any;

  // Get "Padrão" day (dow=7)
  const { data: sundayDay } = await db
    .from("diet_days")
    .select("id")
    .eq("user_id", user.id)
    .eq("day_of_week", 7)
    .single();

  if (!sundayDay) return { error: "Nenhuma dieta padrão cadastrada" };

  const { data: sundayItems } = await db
    .from("meal_items")
    .select("*")
    .eq("diet_day_id", sundayDay.id)
    .order("position");

  if (!sundayItems?.length) return { error: "Dieta padrão não tem itens cadastrados" };

  // Fetch substitutes for sunday items
  const itemIds = sundayItems.map((i: any) => i.id);
  const { data: subs } = await db
    .from("meal_item_substitutes")
    .select("*")
    .in("meal_item_id", itemIds);
  const substitutes: any[] = subs ?? [];

  // Upsert target day
  let { data: targetDay } = await db
    .from("diet_days")
    .select("id")
    .eq("user_id", user.id)
    .eq("day_of_week", targetDow)
    .single();

  if (!targetDay) {
    const { data: newDay, error } = await db
      .from("diet_days")
      .insert({ user_id: user.id, day_of_week: targetDow })
      .select()
      .single();
    if (error) return { error: error.message };
    targetDay = newDay;
  }

  // Copy each item + its substitutes
  for (const item of sundayItems) {
    const { data: newItem, error } = await db
      .from("meal_items")
      .insert({
        diet_day_id: targetDay.id,
        user_id: user.id,
        meal_type: item.meal_type,
        name: item.name,
        grams: item.grams,
        measurement: item.measurement ?? "g",
        position: item.position,
      })
      .select()
      .single();

    if (error || !newItem) continue;

    const itemSubs = substitutes.filter((s: any) => s.meal_item_id === item.id);
    if (itemSubs.length > 0) {
      await db.from("meal_item_substitutes").insert(
        itemSubs.map((s: any) => ({ meal_item_id: newItem.id, name: s.name, grams: s.grams }))
      );
    }
  }

  revalidatePath("/fitness/dieta");
  return { success: true };
}

export async function deleteSubstitute(id: string) {
  const supabase = await createClient();
  const db = supabase as any;
  const { error } = await db.from("meal_item_substitutes").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/fitness/dieta");
  return { success: true };
}
