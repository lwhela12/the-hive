-- Preserve the annual context of feedback without changing existing records.
alter table public.app_feedback add column if not exists vintage integer;
alter table public.app_feedback add constraint app_feedback_vintage_check check(vintage is null or vintage between 2026 and 9999);
