-- Allow authenticated users to save their own Form Saathi checklist rows.
-- Existing form_checklists_owner_all RLS policy remains the row-level security boundary.
grant select, insert, update, delete on table public.form_checklists to authenticated;
