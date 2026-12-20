-- AWAAM SAATHI: initial persistence schema.
-- Apply in Supabase SQL Editor or through the Supabase CLI.
-- Authentication is delegated to Supabase Auth; user-owned rows reference auth.users.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  preferred_language text not null default 'en'
    check (preferred_language in ('en', 'ur', 'pa')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  module text not null check (module in ('bill', 'form', 'family')),
  language text not null default 'en' check (language in ('en', 'ur', 'pa')),
  title text,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'processing', 'completed', 'failed')),
  input_data jsonb not null default '{}'::jsonb,
  result_data jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  case_id uuid references public.cases(id) on delete set null,
  storage_path text not null unique,
  original_filename text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  processing_status text not null default 'uploaded'
    check (processing_status in ('uploaded', 'queued', 'processing', 'processed', 'failed')),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  case_id uuid references public.cases(id) on delete set null,
  utility_type text not null check (utility_type in ('electricity', 'gas', 'other')),
  provider_name text,
  bill_amount numeric(14,2) check (bill_amount is null or bill_amount >= 0),
  units_consumed numeric(14,3) check (units_consumed is null or units_consumed >= 0),
  due_date date,
  currency text not null default 'PKR',
  source_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.form_checklists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  case_id uuid references public.cases(id) on delete set null,
  category text not null,
  title text,
  checklist jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.household_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  case_id uuid references public.cases(id) on delete set null,
  title text not null,
  amount numeric(14,2) not null check (amount > 0),
  transaction_type text not null check (transaction_type in ('income', 'expense')),
  transaction_date date not null default current_date,
  category text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists cases_user_created_idx on public.cases(user_id, created_at desc);
create index if not exists documents_user_created_idx on public.documents(user_id, created_at desc);
create index if not exists bills_user_created_idx on public.bills(user_id, created_at desc);
create index if not exists form_checklists_user_created_idx on public.form_checklists(user_id, created_at desc);
create index if not exists household_transactions_user_date_idx
  on public.household_transactions(user_id, transaction_date desc);

-- Enable Row Level Security on every user-owned table.
alter table public.profiles enable row level security;
alter table public.cases enable row level security;
alter table public.documents enable row level security;
alter table public.bills enable row level security;
alter table public.form_checklists enable row level security;
alter table public.household_transactions enable row level security;

-- Profiles: users can only read and update their own profile.
create policy "profile_select_own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profile_insert_own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profile_update_own" on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Cases and feature records: all operations are restricted to the owning user.
create policy "cases_owner_all" on public.cases
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "documents_owner_all" on public.documents
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "bills_owner_all" on public.bills
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "form_checklists_owner_all" on public.form_checklists
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "household_transactions_owner_all" on public.household_transactions
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Private document bucket. Object paths must start with the authenticated user's UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'awaam-private-documents',
  'awaam-private-documents',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "private_documents_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'awaam-private-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "private_documents_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'awaam-private-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "private_documents_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'awaam-private-documents' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'awaam-private-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "private_documents_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'awaam-private-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- updated_at maintenance triggers.
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger cases_set_updated_at before update on public.cases
  for each row execute function public.set_updated_at();
create trigger bills_set_updated_at before update on public.bills
  for each row execute function public.set_updated_at();
create trigger form_checklists_set_updated_at before update on public.form_checklists
  for each row execute function public.set_updated_at();
create trigger household_transactions_set_updated_at before update on public.household_transactions
  for each row execute function public.set_updated_at();
