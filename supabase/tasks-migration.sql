-- Migration: add recurrence_type to tasks
-- Run in Supabase SQL Editor

alter table tasks
  add column if not exists recurrence_type text
  check (recurrence_type in ('daily', 'weekly', 'monthly'));
