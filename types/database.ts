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

export type PartialTag = Pick<Tag, "id" | "name" | "color">;

export type TaskWithTags = Task & {
  tags: PartialTag[];
  project: Project | null;
};
