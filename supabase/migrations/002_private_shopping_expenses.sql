-- =====================================================================
-- 002：誰看得到什麼（2026-12-22 使用者決定）
--   行程、住宿、航班、攻略、首頁：旅程成員都看得到（不變）
--   準備清單：分「大家的」和「自己的」（不變）
--   購物：只有自己看得到，誰新增的就是誰的
--   記帳：和準備清單一樣，分「大家的」（可以分帳）和「自己的」（只記自己的花費）
-- 在 001_init.sql 之後，到 SQL Editor 整份貼上執行一次。
-- =====================================================================

-- ---------- 購物：只有自己 ----------
-- 原本的「誰要的」欄位用不到了：大家要什麼自己記、自己買
alter table public.shopping_items drop column wanted_by;
alter table public.shopping_items
  add column owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade;

drop policy "members all shopping_items" on public.shopping_items;
create policy "own shopping" on public.shopping_items for all to authenticated
  using (owner_id = auth.uid() and public.is_trip_member(trip_id))
  with check (owner_id = auth.uid() and public.is_trip_member(trip_id));

-- ---------- 記帳：大家的＋自己的 ----------
-- owner_id 有值 = 自己的花費，只有本人看得到，不算進分帳
-- owner_id 空   = 大家的分帳，這趟的成員都看得到
alter table public.expenses
  add column owner_id uuid references auth.users (id) on delete cascade;

-- 自己的花費：一定是自己付、只算自己
create or replace function public.expense_ok(t uuid, owner uuid, payer uuid, users uuid[])
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when owner is null then public.all_members(t, users || payer)
    else owner = auth.uid() and payer = auth.uid() and users = array[auth.uid()]
  end;
$$;
revoke all on function public.expense_ok(uuid, uuid, uuid, uuid[]) from public, anon;
grant execute on function public.expense_ok(uuid, uuid, uuid, uuid[]) to authenticated;

drop policy "members read expenses" on public.expenses;
drop policy "members write expenses" on public.expenses;
drop policy "members update expenses" on public.expenses;
drop policy "members delete expenses" on public.expenses;

create policy "read expenses" on public.expenses for select to authenticated
  using (public.is_trip_member(trip_id) and (owner_id is null or owner_id = auth.uid()));
create policy "write expenses" on public.expenses for insert to authenticated
  with check (public.is_trip_member(trip_id) and public.expense_ok(trip_id, owner_id, paid_by, split_with));
create policy "update expenses" on public.expenses for update to authenticated
  using (public.is_trip_member(trip_id) and (owner_id is null or owner_id = auth.uid()))
  with check (public.is_trip_member(trip_id) and public.expense_ok(trip_id, owner_id, paid_by, split_with));
create policy "delete expenses" on public.expenses for delete to authenticated
  using (public.is_trip_member(trip_id) and (owner_id is null or owner_id = auth.uid()));
