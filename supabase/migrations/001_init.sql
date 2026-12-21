-- =====================================================================
-- 旅遊行程共編：資料表與權限（RLS）
-- 在 Supabase 後台 SQL Editor 整份貼上執行一次。
--
-- 權限原則：
--   1. 每張表都開 RLS，沒有登入的人（anon）什麼都讀不到。
--   2. 只有「這趟旅程的成員」能讀寫這趟的資料，判斷集中在 is_trip_member()。
--   3. 建立旅程、加成員只能透過下面的函式，不能直接寫 trip_members，
--      避免有人把自己加進別人的旅程。
--   4. 個人待辦（owner_id 有值）只有本人看得到。
--
-- 不要存：訂房／訂票編號、取票序號、護照號碼、信用卡資訊、真實姓名（用暱稱）。
-- =====================================================================

-- ---------- 旅程與成員 ----------
create table public.trips (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(title) between 1 and 60),
  start_date    date not null,
  end_date      date not null,
  timezone      text not null default 'Asia/Tokyo',
  base_currency text not null default 'TWD' check (base_currency ~ '^[A-Z]{3}$'),
  jpy_rate      numeric(10, 5) check (jpy_rate > 0),           -- 1 日圓 = 多少 base_currency（台幣），手動設定
  created_by    uuid not null default auth.uid() references auth.users (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 60)
);

create table public.trip_members (
  trip_id   uuid not null references public.trips (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  nickname  text not null check (char_length(nickname) between 1 and 20),
  role      text not null default 'editor' check (role in ('owner', 'editor')),
  joined_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index on public.trip_members (user_id);

-- 是不是這趟旅程的成員／擁有者。security definer：查 trip_members 時不受 RLS 影響，避免規則互相遞迴。
create or replace function public.is_trip_member(t uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trip_members m where m.trip_id = t and m.user_id = auth.uid());
$$;

create or replace function public.is_trip_owner(t uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trip_members m where m.trip_id = t and m.user_id = auth.uid() and m.role = 'owner');
$$;

-- 建立旅程，同時把自己加成擁有者
create or replace function public.create_trip(p_title text, p_start date, p_end date, p_nickname text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception '請先登入'; end if;
  insert into public.trips (title, start_date, end_date, created_by)
  values (p_title, p_start, p_end, auth.uid()) returning id into new_id;
  insert into public.trip_members (trip_id, user_id, nickname, role)
  values (new_id, auth.uid(), p_nickname, 'owner');
  return new_id;
end $$;

-- 擁有者用 Email 把已經有帳號的人加進旅程。查不到帳號時只回 false，不透露其他資訊。
create or replace function public.add_trip_member(p_trip uuid, p_email text, p_nickname text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  if not public.is_trip_owner(p_trip) then raise exception '只有旅程擁有者可以加成員'; end if;
  select u.id into uid from auth.users u where lower(u.email) = lower(trim(p_email));
  if uid is null then return false; end if;
  insert into public.trip_members (trip_id, user_id, nickname)
  values (p_trip, uid, p_nickname)
  on conflict (trip_id, user_id) do update set nickname = excluded.nickname;
  return true;
end $$;

revoke all on function public.is_trip_member(uuid), public.is_trip_owner(uuid),
  public.create_trip(text, date, date, text), public.add_trip_member(uuid, text, text) from public, anon;
grant execute on function public.is_trip_member(uuid), public.is_trip_owner(uuid),
  public.create_trip(text, date, date, text), public.add_trip_member(uuid, text, text) to authenticated;

-- ---------- 行程內容 ----------
create table public.stops (
  id                 uuid primary key default gen_random_uuid(),
  trip_id            uuid not null references public.trips (id) on delete cascade,
  day                date not null,
  position           integer not null default 0,
  arrive_time        time,
  stay_minutes       integer check (stay_minutes between 0 and 1440),
  name               text not null check (char_length(name) between 1 and 80),
  address            text,
  lat                double precision check (lat between -90 and 90),
  lng                double precision check (lng between -180 and 180),
  category           text check (category in ('spot', 'food', 'shop', 'transport', 'stay', 'other')),
  note               text,
  -- 「怎麼到這一站」：從前一站過來的交通
  transport_mode     text check (transport_mode in ('walk', 'train', 'subway', 'bus', 'taxi', 'car', 'flight', 'ferry', 'other')),
  transport_minutes  integer check (transport_minutes between 0 and 1440),
  transport_fare     numeric(10, 2) check (transport_fare >= 0),
  transport_currency text not null default 'JPY',
  transport_note     text,
  updated_at         timestamptz not null default now(),
  updated_by         uuid default auth.uid()
);
create index on public.stops (trip_id, day, position);

create table public.stays (
  id             uuid primary key default gen_random_uuid(),
  trip_id        uuid not null references public.trips (id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 80),
  address        text,
  lat            double precision check (lat between -90 and 90),
  lng            double precision check (lng between -180 and 180),
  check_in       date not null,
  check_in_time  time,
  check_out      date not null,
  check_out_time time,
  note           text,
  updated_at     timestamptz not null default now(),
  updated_by     uuid default auth.uid(),
  check (check_out > check_in)
);
create index on public.stays (trip_id, check_in);

create table public.flights (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips (id) on delete cascade,
  direction    text not null default 'outbound' check (direction in ('outbound', 'return', 'other')),
  airline      text,
  flight_no    text check (flight_no ~ '^[A-Z0-9]{2,3} ?[0-9]{1,4}[A-Z]?$'),
  from_airport text check (from_airport ~ '^[A-Z]{3}$'),
  to_airport   text check (to_airport ~ '^[A-Z]{3}$'),
  depart_date  date,
  depart_time  time,
  arrive_date  date,
  arrive_time  time,
  baggage      text,
  note         text,
  updated_at   timestamptz not null default now(),
  updated_by   uuid default auth.uid()
);

-- ---------- 分帳記帳 ----------
create table public.expenses (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  paid_by    uuid not null references auth.users (id),
  amount     numeric(12, 2) not null check (amount > 0),
  currency   text not null default 'JPY' check (currency ~ '^[A-Z]{3}$'),
  rate       numeric(10, 5) not null default 1 check (rate > 0),   -- 1 單位 currency = 多少 base_currency
  category   text,
  spent_on   date,
  split_with uuid[] not null check (cardinality(split_with) >= 1),
  note       text,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index on public.expenses (trip_id, spent_on);

-- ---------- 準備、攻略、購物 ----------
create table public.checklist_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  kind       text not null default 'packing' check (kind in ('packing', 'todo')),
  title      text not null check (char_length(title) between 1 and 80),
  owner_id   uuid references auth.users (id),      -- 有值 = 個人項目，只有本人看得到
  assignee   uuid references auth.users (id),      -- 共用項目由誰負責，空 = 大家
  done       boolean not null default false,
  position   integer not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

create table public.places (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  category   text not null default 'spot' check (category in ('spot', 'food', 'shop', 'transport', 'other')),
  region     text,
  address    text,
  lat        double precision check (lat between -90 and 90),
  lng        double precision check (lng between -180 and 180),
  hours      text,
  price      text,
  stay_hint  text,
  url        text check (url ~ '^https?://'),
  note       text,
  favorite   boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

create table public.shopping_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  qty        integer not null default 1 check (qty between 1 and 999),
  price      numeric(12, 2) check (price >= 0),
  currency   text not null default 'JPY',
  wanted_by  uuid references auth.users (id),
  where_to   text,
  bought     boolean not null default false,
  note       text,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

-- ---------- 自動記錄誰、什麼時候改的 ----------
create or replace function public.touch_updated()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_table_name <> 'trips' then new.updated_by := auth.uid(); end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['trips','stops','stays','flights','expenses','checklist_items','places','shopping_items'] loop
    execute format('create trigger touch_%1$s before update on public.%1$I for each row execute function public.touch_updated()', t);
  end loop;
end $$;

-- ---------- RLS ----------
alter table public.trips           enable row level security;
alter table public.trip_members    enable row level security;
alter table public.stops           enable row level security;
alter table public.stays           enable row level security;
alter table public.flights         enable row level security;
alter table public.expenses        enable row level security;
alter table public.checklist_items enable row level security;
alter table public.places          enable row level security;
alter table public.shopping_items  enable row level security;

-- 資料表權限：只開給登入的人，未登入（anon）什麼都不給；能碰到哪幾筆，再由下面的 RLS 規則決定。
-- 新版 Supabase 建專案時可以選擇「不自動開放新資料表」，所以這裡明確寫出來，兩種設定都能用。
revoke all on public.trips, public.trip_members, public.stops, public.stays, public.flights,
  public.expenses, public.checklist_items, public.places, public.shopping_items from anon, authenticated;
-- 旅程和成員只能透過 create_trip()／add_trip_member() 新增，所以不給 insert
grant select, update, delete on public.trips to authenticated;
grant select, delete on public.trip_members to authenticated;
grant select, insert, update, delete on public.stops, public.stays, public.flights,
  public.expenses, public.checklist_items, public.places, public.shopping_items to authenticated;

-- 旅程：成員可讀；只有擁有者能改、刪。新增只能用 create_trip()。
create policy "members read trips" on public.trips for select to authenticated using (public.is_trip_member(id));
create policy "owner updates trips" on public.trips for update to authenticated using (public.is_trip_owner(id)) with check (public.is_trip_owner(id));
create policy "owner deletes trips" on public.trips for delete to authenticated using (public.is_trip_owner(id));

-- 成員名單：成員可讀；自己可以改自己的暱稱；擁有者可以移除成員。新增只能用 add_trip_member()。
create policy "members read members" on public.trip_members for select to authenticated using (public.is_trip_member(trip_id));
-- 用欄位權限限制只能改 nickname，role 改不了（不能在這張表的規則裡再查這張表，會無限遞迴）
revoke update on public.trip_members from authenticated, anon;
grant update (nickname) on public.trip_members to authenticated;
create policy "self updates nickname" on public.trip_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- 擁有者可以移除其他成員（不能移除自己，避免旅程沒有擁有者）
create policy "owner removes members" on public.trip_members for delete to authenticated
  using (public.is_trip_owner(trip_id) and user_id <> auth.uid());

-- 一般內容：這趟的成員都能讀寫
do $$
declare t text;
begin
  foreach t in array array['stops','stays','flights','places','shopping_items'] loop
    execute format('create policy "members all %1$s" on public.%1$I for all to authenticated using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id))', t);
  end loop;
end $$;

-- 記帳：成員都能讀寫，但付款人和分攤的人必須都是這趟的成員
create or replace function public.all_members(t uuid, users uuid[])
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from unnest(users) u
    where not exists (select 1 from public.trip_members m where m.trip_id = t and m.user_id = u)
  );
$$;
revoke all on function public.all_members(uuid, uuid[]) from public, anon;
grant execute on function public.all_members(uuid, uuid[]) to authenticated;

create policy "members read expenses" on public.expenses for select to authenticated using (public.is_trip_member(trip_id));
create policy "members write expenses" on public.expenses for insert to authenticated
  with check (public.is_trip_member(trip_id) and public.all_members(trip_id, split_with || paid_by));
create policy "members update expenses" on public.expenses for update to authenticated
  using (public.is_trip_member(trip_id)) with check (public.is_trip_member(trip_id) and public.all_members(trip_id, split_with || paid_by));
create policy "members delete expenses" on public.expenses for delete to authenticated using (public.is_trip_member(trip_id));

-- 準備清單：共用項目成員都看得到；個人項目只有本人
create policy "read checklist" on public.checklist_items for select to authenticated
  using (public.is_trip_member(trip_id) and (owner_id is null or owner_id = auth.uid()));
create policy "write checklist" on public.checklist_items for insert to authenticated
  with check (public.is_trip_member(trip_id) and (owner_id is null or owner_id = auth.uid()));
create policy "update checklist" on public.checklist_items for update to authenticated
  using (public.is_trip_member(trip_id) and (owner_id is null or owner_id = auth.uid()))
  with check (public.is_trip_member(trip_id) and (owner_id is null or owner_id = auth.uid()));
create policy "delete checklist" on public.checklist_items for delete to authenticated
  using (public.is_trip_member(trip_id) and (owner_id is null or owner_id = auth.uid()));

-- ---------- 即時同步（Realtime 也會套用上面的 RLS） ----------
alter publication supabase_realtime add table
  public.trips, public.trip_members, public.stops, public.stays, public.flights,
  public.expenses, public.checklist_items, public.places, public.shopping_items;
