-- Migration: add recurrence_type + long-task fields to tasks
-- Run in Supabase SQL Editor

alter table tasks
  add column if not exists recurrence_type text
  check (recurrence_type in ('daily', 'weekly', 'monthly'));

alter table tasks
  add column if not exists is_long_task boolean not null default false;

alter table tasks
  add column if not exists is_in_progress boolean not null default false;

alter table tasks
  add column if not exists started_at date null;
