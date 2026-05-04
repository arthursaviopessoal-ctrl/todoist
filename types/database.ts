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
          recurrence_type: "daily" | "weekly" | "monthly" | null;
          recurrence_parent_id: string | null;
          has_time: boolean;
          energy_level: "high" | "medium" | "low" | null;
          is_long_task: boolean;
          is_in_progress: boolean;
          started_at: string | null;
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
          recurrence_type?: "daily" | "weekly" | "monthly" | null;
          recurrence_parent_id?: string | null;
          has_time?: boolean;
          energy_level?: "high" | "medium" | "low" | null;
          is_long_task?: boolean;
          is_in_progress?: boolean;
          started_at?: string | null;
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
          recurrence_type?: "daily" | "weekly" | "monthly" | null;
          recurrence_parent_id?: string | null;
          has_time?: boolean;
          energy_level?: "high" | "medium" | "low" | null;
          is_long_task?: boolean;
          is_in_progress?: boolean;
          started_at?: string | null;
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
      credit_cards: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          limit_amount: number;
          best_purchase_day: number;
          due_day: number;
          color: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          limit_amount: number;
          best_purchase_day: number;
          due_day: number;
          color?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          limit_amount?: number;
          best_purchase_day?: number;
          due_day?: number;
          color?: string;
          created_at?: string;
        };
      };
      card_purchases: {
        Row: {
          id: string;
          card_id: string;
          name: string;
          place: string | null;
          category: string;
          total_amount: number;
          is_installment: boolean;
          is_recurring: boolean;
          installments_count: number;
          installment_amount: number;
          purchase_date: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          card_id: string;
          name: string;
          place?: string | null;
          category: string;
          total_amount: number;
          is_installment?: boolean;
          is_recurring?: boolean;
          installments_count?: number;
          installment_amount?: number;
          purchase_date: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          card_id?: string;
          name?: string;
          place?: string | null;
          category?: string;
          total_amount?: number;
          is_installment?: boolean;
          is_recurring?: boolean;
          installments_count?: number;
          installment_amount?: number;
          purchase_date?: string;
          created_at?: string;
        };
      };
      bank_accounts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          bank_name: string;
          checking_balance: number;
          investment_balance: number;
          color: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          bank_name: string;
          checking_balance?: number;
          investment_balance?: number;
          color?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          bank_name?: string;
          checking_balance?: number;
          investment_balance?: number;
          color?: string;
          created_at?: string;
        };
      };
      bank_transactions: {
        Row: {
          id: string;
          account_id: string;
          type: "in" | "out";
          amount: number;
          description: string;
          date: string;
          bill_payment_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          account_id: string;
          type: "in" | "out";
          amount: number;
          description: string;
          date: string;
          bill_payment_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          account_id?: string;
          type?: "in" | "out";
          amount?: number;
          description?: string;
          date?: string;
          bill_payment_id?: string | null;
          created_at?: string;
        };
      };
      bills: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          category: string;
          amount: number;
          due_day: number;
          recurrence: "monthly" | "bimonthly" | "quarterly" | "semiannual" | "annual" | "once";
          card_id: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          category: string;
          amount: number;
          due_day: number;
          recurrence?: "monthly" | "bimonthly" | "quarterly" | "semiannual" | "annual" | "once";
          card_id?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          category?: string;
          amount?: number;
          due_day?: number;
          recurrence?: "monthly" | "bimonthly" | "quarterly" | "semiannual" | "annual" | "once";
          card_id?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
      };
      bill_payments: {
        Row: {
          id: string;
          bill_id: string;
          month: number;
          year: number;
          is_paid: boolean;
          paid_date: string | null;
          account_id: string | null;
          amount_paid: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          bill_id: string;
          month: number;
          year: number;
          is_paid?: boolean;
          paid_date?: string | null;
          account_id?: string | null;
          amount_paid?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          bill_id?: string;
          month?: number;
          year?: number;
          is_paid?: boolean;
          paid_date?: string | null;
          account_id?: string | null;
          amount_paid?: number | null;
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

// Financial types
export type CreditCard = Database["public"]["Tables"]["credit_cards"]["Row"];
export type CardPurchase = Database["public"]["Tables"]["card_purchases"]["Row"];
export type BankAccount = Database["public"]["Tables"]["bank_accounts"]["Row"];
export type BankTransaction = Database["public"]["Tables"]["bank_transactions"]["Row"];
export type Bill = Database["public"]["Tables"]["bills"]["Row"];
export type BillPayment = Database["public"]["Tables"]["bill_payments"]["Row"];

export type CreditCardWithPurchases = CreditCard & {
  purchases: CardPurchase[];
};

export type BillWithPayments = Bill & {
  payments: BillPayment[];
  card: CreditCard | null;
};

export const PURCHASE_CATEGORIES = [
  "supermercado",
  "casa",
  "carro",
  "lazer",
  "saude",
  "educacao",
  "restaurante",
  "transporte",
  "assinatura",
  "trabalho",
  "outro",
] as const;

export type PurchaseCategory = (typeof PURCHASE_CATEGORIES)[number];

export const PURCHASE_CATEGORY_LABELS: Record<PurchaseCategory, string> = {
  supermercado: "Supermercado",
  casa: "Casa",
  carro: "Carro",
  lazer: "Lazer",
  saude: "Saúde",
  educacao: "Educação",
  restaurante: "Restaurante",
  transporte: "Transporte",
  assinatura: "Assinatura",
  trabalho: "Trabalho",
  outro: "Outro",
};

export const BILL_RECURRENCE_LABELS: Record<Bill["recurrence"], string> = {
  monthly: "Mensal",
  bimonthly: "Bimestral",
  quarterly: "Trimestral",
  semiannual: "Semestral",
  annual: "Anual",
  once: "Única vez",
};
