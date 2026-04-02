export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      projects: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          color: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          color: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          color?: string;
          created_at?: string;
        };
      };
      tags: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          color: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          color: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          color?: string;
          created_at?: string;
        };
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          execution_date: string | null;
          project_id: string | null;
          priority_level: number;
          is_completed: boolean;
          is_recurring: boolean;
          recurrence_parent_id: string | null;
          has_time: boolean;
          energy_level: "high" | "medium" | "low" | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          title: string;
          description?: string | null;
          execution_date?: string | null;
          project_id?: string | null;
          priority_level?: number;
          is_completed?: boolean;
          is_recurring?: boolean;
          recurrence_parent_id?: string | null;
          has_time?: boolean;
          energy_level?: "high" | "medium" | "low" | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          description?: string | null;
          execution_date?: string | null;
          project_id?: string | null;
          priority_level?: number;
          is_completed?: boolean;
          is_recurring?: boolean;
          recurrence_parent_id?: string | null;
          has_time?: boolean;
          energy_level?: "high" | "medium" | "low" | null;
          created_at?: string;
        };
      };
      task_tags: {
        Row: {
          task_id: string;
          tag_id: string;
        };
        Insert: {
          task_id: string;
          tag_id: string;
        };
        Update: {
          task_id?: string;
          tag_id?: string;
        };
      };
      goals: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          deadline: string | null;
          status: "active" | "completed" | "abandoned";
          is_priority: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          title: string;
          description?: string | null;
          deadline?: string | null;
          status?: "active" | "completed" | "abandoned";
          is_priority?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          description?: string | null;
          deadline?: string | null;
          status?: "active" | "completed" | "abandoned";
          is_priority?: boolean;
          created_at?: string;
        };
      };
      goal_tasks: {
        Row: {
          goal_id: string;
          task_id: string;
        };
        Insert: {
          goal_id: string;
          task_id: string;
        };
        Update: {
          goal_id?: string;
          task_id?: string;
        };
      };
      habits: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          target_days_per_week: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          title: string;
          target_days_per_week?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          target_days_per_week?: number;
          created_at?: string;
        };
      };
      habit_logs: {
        Row: {
          id: string;
          habit_id: string;
          logged_date: string;
        };
        Insert: {
          id?: string;
          habit_id: string;
          logged_date: string;
        };
        Update: {
          id?: string;
          habit_id?: string;
          logged_date?: string;
        };
      };
      lists: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          created_at?: string;
        };
      };
      list_items: {
        Row: {
          id: string;
          list_id: string;
          text: string;
          is_checked: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          list_id: string;
          text: string;
          is_checked?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          list_id?: string;
          text?: string;
          is_checked?: boolean;
          created_at?: string;
        };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}

// Derived convenience types
export type Project = Database["public"]["Tables"]["projects"]["Row"];
export type Tag = Database["public"]["Tables"]["tags"]["Row"];
export type Task = Database["public"]["Tables"]["tasks"]["Row"];
export type TaskTag = Database["public"]["Tables"]["task_tags"]["Row"];
export type Goal = Database["public"]["Tables"]["goals"]["Row"];
export type GoalTask = Database["public"]["Tables"]["goal_tasks"]["Row"];

export type PartialTag = Pick<Tag, "id" | "name" | "color">;

export type TaskWithTags = Task & {
  tags: PartialTag[];
  project: Project | null;
};

export type GoalWithTasks = Goal & {
  tasks: TaskWithTags[];
};

export type Habit = Database["public"]["Tables"]["habits"]["Row"];
export type HabitLog = Database["public"]["Tables"]["habit_logs"]["Row"];

export type HabitWithLogs = Habit & {
  logs: HabitLog[];
};

export type List = Database["public"]["Tables"]["lists"]["Row"];
export type ListItem = Database["public"]["Tables"]["list_items"]["Row"];

export type ListWithItems = List & {
  items: ListItem[];
};
