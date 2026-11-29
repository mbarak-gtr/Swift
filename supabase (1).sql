-- SWIFT starter database (run in Supabase SQL Editor).
-- IMPORTANT: This is a starter schema. Before public launch, tighten policies,
-- add driver verification, server-side fare validation and an admin-only role workflow.

create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  passenger_id uuid not null references auth.users(id) on delete cascade,
  passenger_name text,
  driver_id uuid references auth.users(id) on delete set null,
  pickup text not null,
  destination text not null,
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  destination_lat double precision not null,
  destination_lng double precision not null,
  distance_km numeric(8,2) not null,
  fare_ksh integer not null,
  payment_method text not null check (payment_method in ('cash','mpesa')),
  status text not null default 'requested' check (status in ('requested','accepted','completed','cancelled')),
  created_at timestamptz not null default now()
);

alter table public.rides enable row level security;

-- Passengers can create ride requests only for themselves.
drop policy if exists "Passengers create own rides" on public.rides;
create policy "Passengers create own rides" on public.rides
for insert to authenticated
with check (auth.uid() = passenger_id and driver_id is null and status = 'requested');

-- Passengers can read their own rides; assigned drivers can read their trips.
drop policy if exists "Riders read own rides" on public.rides;
create policy "Riders read own rides" on public.rides
for select to authenticated
using (auth.uid() = passenger_id or auth.uid() = driver_id);

-- Drivers can accept unassigned requests and update their assigned trips.
-- For a production service, move assignment and status transitions into
-- server-side functions to prevent race conditions and unauthorized changes.
drop policy if exists "Drivers accept requested rides" on public.rides;
create policy "Drivers accept requested rides" on public.rides
for update to authenticated
using (status = 'requested' or auth.uid() = driver_id)
with check (auth.uid() = driver_id);

-- Do not create public admin access. Add a trusted admin role and policies
-- through a server-controlled process before enabling the admin dashboard.
