export type WorkoutDay = {
  id: string;
  user_id: string;
  day_of_week: number;
  name: string | null;
  created_at: string;
};

export type ExerciseType = "warmup" | "workout" | "cardio";

export type Exercise = {
  id: string;
  workout_day_id: string;
  user_id: string;
  name: string;
  reference_url: string | null;
  sets: number;
  reps: string;
  exercise_type: ExerciseType;
  position: number;
  created_at: string;
};

export type WorkoutDayWithExercises = WorkoutDay & {
  exercises: Exercise[];
};

export type MealType = "breakfast" | "lunch" | "snack" | "dinner";

export type DietDay = {
  id: string;
  user_id: string;
  day_of_week: number;
  created_at: string;
};

export type MealItem = {
  id: string;
  diet_day_id: string;
  user_id: string;
  meal_type: MealType;
  name: string;
  grams: number | null;
  measurement: "g" | "un";
  position: number;
  created_at: string;
};

export type MealItemSubstitute = {
  id: string;
  meal_item_id: string;
  name: string;
  grams: number | null;
  created_at: string;
};

export type MealItemWithSubstitutes = MealItem & {
  substitutes: MealItemSubstitute[];
};

export type DietDayWithMeals = DietDay & {
  items: MealItemWithSubstitutes[];
};
