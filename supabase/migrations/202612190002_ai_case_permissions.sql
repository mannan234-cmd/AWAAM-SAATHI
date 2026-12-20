-- Permissions for authenticated, user-scoped AI case persistence.
-- RLS policies from the initial schema remain the security boundary.
grant select, insert, update, delete on table public.cases to authenticated;
grant select, insert, update, delete on table public.documents to authenticated;
grant select, insert, update, delete on table public.bills to authenticated;
grant select, insert, update, delete on table public.form_checklists to authenticated;
