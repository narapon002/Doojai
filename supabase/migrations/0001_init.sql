-- =====================================================================
-- ดูใจ · โครงฐานข้อมูลเริ่มต้นสำหรับ Supabase
-- รันใน Supabase > SQL Editor หรือ `supabase db push`
-- หลักการ: เบราว์เซอร์อ่าน/เขียนได้เฉพาะข้อมูลของตัวเองตาม RLS
--          การเพิ่มสิทธิ์และยืนยันการจ่ายเงินทำได้จากเซิร์ฟเวอร์ (service role) เท่านั้น
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- โปรไฟล์สมาชิก ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  first_name  text,
  last_name   text,
  nick        text,
  phone       text,
  birth_date  date check (birth_date >= date '1900-01-01' and birth_date <= current_date),  -- ปี ค.ศ. และไม่เป็นวันในอนาคต
  gender      text,
  role        text not null default 'member' check (role in ('member','admin')),
  status      text not null default 'active' check (status in ('active','suspended')),
  created_at  timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and status = 'active');
$$;
-- ใช้ใน policy ที่กำหนด to authenticated เท่านั้น anon จึงไม่ต้องเรียกได้
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- สร้างโปรไฟล์อัตโนมัติเมื่อมีผู้ใช้ใหม่
-- สร้างโปรไฟล์เมื่ออีเมลได้รับการยืนยันแล้วเท่านั้น
-- Google: ยืนยันตั้งแต่สร้างบัญชี (insert) / อีเมล + รหัส 6 หลัก: ยืนยันตอน verifyOtp (update email_confirmed_at)
-- ผู้ที่ขอรหัสแต่ไม่เคยยืนยันจึงไม่มีแถวใน profiles และไม่โผล่ในหน้าสมาชิกของแอดมิน
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is null then return new; end if;
  insert into public.profiles (id, email, first_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;  -- เรียกจาก trigger เท่านั้น
create trigger on_auth_user_created after insert or update of email_confirmed_at on auth.users
  for each row execute function public.handle_new_user();

-- บันทึกข้อมูลจากฟอร์มสมัครหลังยืนยันรหัส: upsert แถวของตัวเอง เติมเฉพาะช่องที่ยังว่าง (ไม่เขียนทับบัญชีเดิม)
-- ใช้แทน update ตรง เพื่อไม่พังถ้า trigger ยังไม่ได้สร้างแถว
create or replace function public.complete_profile(p_first text, p_last text, p_nick text, p_phone text, p_birth date)
returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); em text; confirmed timestamptz;
begin
  if uid is null then raise exception 'ต้องเข้าสู่ระบบ'; end if;
  select email, email_confirmed_at into em, confirmed from auth.users where id = uid;
  if confirmed is null then raise exception 'ยังไม่ได้ยืนยันอีเมล'; end if;
  if char_length(coalesce(p_first, '')) > 100 or char_length(coalesce(p_last, '')) > 100 or char_length(coalesce(p_nick, '')) > 50 then raise exception 'ชื่อยาวเกินไป'; end if;
  if p_phone is not null and p_phone !~ '^[0-9]{9,10}$' then raise exception 'เบอร์โทรไม่ถูกต้อง'; end if;
  if p_birth is not null and (p_birth < date '1900-01-01' or p_birth > current_date) then raise exception 'วันเกิดไม่ถูกต้อง'; end if;
  insert into public.profiles as p (id, email, first_name, last_name, nick, phone, birth_date)
  values (uid, em, nullif(p_first, ''), nullif(p_last, ''), nullif(p_nick, ''), nullif(p_phone, ''), p_birth)
  on conflict (id) do update set
    first_name = coalesce(p.first_name, excluded.first_name),
    last_name  = coalesce(p.last_name, excluded.last_name),
    nick       = coalesce(p.nick, excluded.nick),
    phone      = coalesce(p.phone, excluded.phone),
    birth_date = coalesce(p.birth_date, excluded.birth_date);
end $$;
revoke execute on function public.complete_profile(text, text, text, text, date) from public, anon;
grant execute on function public.complete_profile(text, text, text, text, date) to authenticated;

alter table public.profiles enable row level security;
create policy "profiles: read own or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles: update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: admin update" on public.profiles for update to authenticated using (public.is_admin());
-- สมาชิกแก้ได้เฉพาะคอลัมน์ข้อมูลส่วนตัว แก้ role/status เองไม่ได้
revoke update on public.profiles from authenticated;
grant update (first_name, last_name, nick, phone, birth_date, gender) on public.profiles to authenticated;

-- ---------- สินค้าและโปรโมชั่น ----------
create table public.products (
  id            text primary key,
  name          text not null,
  type          text not null check (type in ('single','pack','sub')),
  price         integer not null check (price > 0),
  full_price    integer not null,
  quota_four    integer not null default 0 check (quota_four >= 0),
  quota_celtic  integer not null default 0 check (quota_celtic >= 0),
  validity_days integer not null check (validity_days between 1 and 730),
  description   text,
  active        boolean not null default true,
  sort          integer not null default 0,
  check (full_price >= price),
  check (quota_four + quota_celtic > 0)
);
alter table public.products enable row level security;
create policy "products: public read active" on public.products for select to anon, authenticated using (active);
create policy "products: admin write" on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.products (id, name, type, price, full_price, quota_four, quota_celtic, validity_days, description, sort) values
  ('p-four-1', 'ไพ่ 4 ใบ · 1 ครั้ง',        'single', 39,  39,  1, 0, 180, 'จ่ายต่อครั้ง', 1),
  ('p-four-5', 'ไพ่ 4 ใบ · ชุด 5 ครั้ง',     'pack',   156, 195, 5, 0, 180, 'ใช้ได้ 6 เดือน', 2),
  ('p-cel-1',  'เซลติกครอส · 1 ครั้ง',       'single', 69,  69,  0, 1, 180, 'จ่ายต่อครั้ง', 3),
  ('p-cel-5',  'เซลติกครอส · ชุด 5 ครั้ง',    'pack',   276, 345, 0, 5, 180, 'ใช้ได้ 6 เดือน', 4),
  ('p-month',  'สมาชิกรายเดือน',             'sub',    299, 299, 12, 4, 30, 'ไพ่ 4 ใบ 12 ครั้ง + เซลติกครอส 4 ครั้งต่อเดือน สิทธิ์ไม่ทบ', 5);

create table public.promos (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9_-]{3,20}$'),
  name        text not null,
  type        text not null check (type in ('percent','amount')),
  value       integer not null check (value > 0),
  applies_to  text[],                     -- null = ทุกสินค้า
  start_date  date not null,
  end_date    date,
  max_uses    integer not null default 0, -- 0 = ไม่จำกัด
  used        integer not null default 0,
  active      boolean not null default true,
  check (type <> 'percent' or value <= 90)
);
alter table public.promos enable row level security;
-- ไม่เปิดให้ลูกค้าอ่านรายการโค้ดทั้งหมด ตรวจโค้ดผ่าน check_promo() แทน
create policy "promos: admin all" on public.promos for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.promos (code, name, type, value, start_date, end_date, max_uses) values
  ('WELCOME10', 'ลด 10% สมาชิกใหม่', 'percent', 10, '2026-10-01', '2026-12-31', 1000),
  ('NEWYEAR20', 'ลด 20% ต้อนรับปีใหม่', 'percent', 20, '2026-12-25', '2027-01-10', 500);

create or replace function public.check_promo(p_code text, p_product text)
returns table (ok boolean, reason text, type text, value integer, start_date date)
language plpgsql stable security definer set search_path = public as $$
declare r public.promos; t date := (now() at time zone 'Asia/Bangkok')::date;
begin
  select * into r from public.promos where code = upper(trim(p_code)) and active;
  if not found or (r.applies_to is not null and not (p_product = any(r.applies_to))) then
    return query select false, 'ไม่พบโค้ดนี้'::text, null::text, null::integer, null::date; return; end if;
  if t < r.start_date then return query select false, 'notyet'::text, null::text, null::integer, r.start_date; return; end if;
  if r.end_date is not null and t > r.end_date then return query select false, 'โค้ดนี้หมดเขตแล้ว'::text, null::text, null::integer, null::date; return; end if;
  if r.max_uses > 0 and r.used >= r.max_uses then return query select false, 'โค้ดนี้ถูกใช้ครบแล้ว'::text, null::text, null::integer, null::date; return; end if;
  return query select true, null::text, r.type, r.value, r.start_date;
end $$;
grant execute on function public.check_promo(text, text) to anon, authenticated;

-- ---------- การจ่ายเงินและแพ็กเกจ ----------
-- ทั้งสองตาราง ลูกค้าอ่านได้อย่างเดียว การสร้าง/แก้ไขทำผ่าน Edge Function ที่ใช้ service role
create table public.payments (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references auth.users(id) on delete set null,
  product_id     text not null references public.products(id),
  product_name   text not null,
  list_price     integer not null,
  discount       integer not null default 0,
  amount         integer not null,
  promo_code     text,
  method         text,
  status         text not null default 'pending' check (status in ('pending','paid','failed','refunded')),
  provider       text,
  provider_ref   text unique,
  created_at     timestamptz not null default now(),
  paid_at        timestamptz,
  refund_reason  text,
  refunded_at    timestamptz
);
alter table public.payments enable row level security;
create policy "payments: read own or admin" on public.payments for select to authenticated using (user_id = auth.uid() or public.is_admin());

create table public.packs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  product_id    text not null references public.products(id),
  payment_id    uuid references public.payments(id) on delete set null,
  name          text not null,
  quota_four    integer not null default 0,
  quota_celtic  integer not null default 0,
  used_four     integer not null default 0 check (used_four >= 0 and used_four <= quota_four),
  used_celtic   integer not null default 0 check (used_celtic >= 0 and used_celtic <= quota_celtic),
  start_at      timestamptz not null default now(),
  expire_at     timestamptz not null,
  revoked       boolean not null default false,
  source        text not null default 'purchase' check (source in ('purchase','admin')),
  note          text,
  created_at    timestamptz not null default now()
);
create index packs_user_idx on public.packs(user_id);
alter table public.packs enable row level security;
create policy "packs: read own or admin" on public.packs for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- บันทึกการหักสิทธิ์ต่อ "การดูดวง 1 ครั้ง" (key มาจากหน้าเว็บ) กันหักซ้ำเมื่อกดรัวหรือรีโหลดระหว่างเปิดไพ่
create table public.credit_uses (
  user_id     uuid not null references auth.users(id) on delete cascade,
  key         text not null check (char_length(key) between 1 and 64),
  pack_id     uuid references public.packs(id) on delete set null,
  spread      text not null check (spread in ('four','celtic')),
  created_at  timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.credit_uses enable row level security;
create policy "credit_uses: read own or admin" on public.credit_uses for select
  to authenticated using (user_id = (select auth.uid()) or public.is_admin());
revoke insert, update, delete on public.credit_uses from anon, authenticated;  -- เขียนผ่าน use_credit() เท่านั้น

-- หักสิทธิ์ 1 ครั้งจากแพ็กเกจที่ใกล้หมดอายุที่สุด (เรียกตอนผู้ใช้กดเปิดไพ่)
-- p_key ซ้ำ = ไม่หักซ้ำ คืนสิทธิ์คงเหลือเดิม
create or replace function public.use_credit(p_spread text, p_key text default null) returns integer
language plpgsql security definer set search_path = public as $$
declare k public.packs; remaining integer; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'ต้องเข้าสู่ระบบ'; end if;
  if p_spread not in ('four','celtic') then raise exception 'รูปแบบไม่ถูกต้อง'; end if;
  if exists (select 1 from public.profiles where id = uid and status = 'suspended') then raise exception 'บัญชีนี้ถูกระงับ'; end if;
  if p_key is not null then
    -- จองคีย์ก่อน (ล็อกแถวคีย์) ถ้ามีอยู่แล้วแปลว่าหักไปแล้ว
    insert into public.credit_uses (user_id, key, spread) values (uid, p_key, p_spread) on conflict do nothing;
    if not found then
      -- คีย์เดิมต้องเป็นการดูแบบเดียวกัน ไม่อย่างนั้นปฏิเสธ (กันเอาคีย์ที่หักแล้วไปเปิดอีกแบบฟรี)
      if not exists (select 1 from public.credit_uses where user_id = uid and key = p_key and spread = p_spread) then
        raise exception 'รหัสการดูนี้ใช้กับการดูแบบอื่นไปแล้ว';
      end if;
      select coalesce(sum(case when p_spread = 'four' then quota_four - used_four else quota_celtic - used_celtic end), 0) into remaining
        from public.packs where user_id = uid and not revoked and expire_at > now();
      return remaining;
    end if;
  end if;
  select * into k from public.packs
   where user_id = uid and not revoked and expire_at > now()
     and (case when p_spread = 'four' then quota_four - used_four else quota_celtic - used_celtic end) > 0
   order by expire_at asc limit 1 for update;
  if not found then raise exception 'ไม่มีสิทธิ์คงเหลือ'; end if;  -- ยกเลิกทั้งธุรกรรม รวมถึงคีย์ที่จองไว้
  if p_spread = 'four' then update public.packs set used_four = used_four + 1 where id = k.id;
  else update public.packs set used_celtic = used_celtic + 1 where id = k.id; end if;
  if p_key is not null then update public.credit_uses set pack_id = k.id where user_id = uid and key = p_key; end if;
  select coalesce(sum(case when p_spread = 'four' then quota_four - used_four else quota_celtic - used_celtic end), 0) into remaining
    from public.packs where user_id = uid and not revoked and expire_at > now();
  return remaining;
end $$;
revoke execute on function public.use_credit(text, text) from public, anon;
grant execute on function public.use_credit(text, text) to authenticated;

-- ยืนยันการชำระเงินแบบ atomic: payments -> paid, สร้าง packs, นับการใช้โค้ด (กัน max_uses)
-- เรียกได้เฉพาะ service role (Edge Function create-checkout โหมดทดลอง และ payment-webhook)
-- เรียกซ้ำกับรายการที่ paid แล้วจะคืนแพ็กเกจเดิม ไม่ให้สิทธิ์ซ้ำ
create or replace function public.fulfill_payment(p_payment uuid, p_provider_ref text default null)
returns public.packs
language plpgsql security definer set search_path = public as $$
declare pay public.payments; p public.products; k public.packs; t timestamptz := now();
begin
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'ไม่พบรายการชำระเงิน'; end if;
  if pay.status = 'paid' then
    select * into k from public.packs where payment_id = pay.id limit 1;
    return k;
  end if;
  if pay.status <> 'pending' then raise exception 'รายการนี้ไม่อยู่ในสถานะรอชำระ'; end if;
  select * into p from public.products where id = pay.product_id;
  if pay.promo_code is not null then
    update public.promos set used = used + 1
     where code = pay.promo_code and active and (max_uses = 0 or used < max_uses);
    if not found then raise exception 'โค้ดนี้ถูกใช้ครบแล้ว'; end if;
  end if;
  update public.payments set status = 'paid', paid_at = t, provider_ref = coalesce(p_provider_ref, provider_ref) where id = pay.id;
  -- อายุนับเป็นช่วง 24 ชม. ตั้งแต่เวลาที่ชำระสำเร็จ
  insert into public.packs (user_id, product_id, payment_id, name, quota_four, quota_celtic, start_at, expire_at)
  values (pay.user_id, p.id, pay.id, p.name, p.quota_four, p.quota_celtic, t, t + make_interval(days => p.validity_days))
  returning * into k;
  return k;
end $$;
revoke execute on function public.fulfill_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.fulfill_payment(uuid, text) to service_role;
create unique index packs_payment_uidx on public.packs(payment_id) where payment_id is not null;

-- ---------- ประวัติการดูดวงและสมุดระบายใจ ----------
create table public.readings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  spread      text not null check (spread in ('four','celtic')),
  question    text,
  sig         text,
  title       text,
  lines       jsonb not null default '[]',
  positions   jsonb not null default '[]',
  client_key  text check (char_length(client_key) <= 64),  -- รหัสการดูจากหน้าเว็บ กันบันทึกซ้ำ
  constraint readings_user_client_key unique (user_id, client_key)
);
create index readings_user_idx on public.readings(user_id, created_at desc);
alter table public.readings enable row level security;
create policy "readings: own" on public.readings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "readings: admin read" on public.readings for select to authenticated using (public.is_admin());

-- สมุดระบายใจเป็นข้อมูลอ่อนไหว: เจ้าของอ่านได้คนเดียว แอดมินเห็นได้แค่จำนวน (ผ่าน journal_count)
create table public.journal_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  text        text not null check (char_length(text) <= 1000),
  ctx         text
);
alter table public.journal_entries enable row level security;
create policy "journal: own only" on public.journal_entries for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.journal_count(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then (select count(*)::int from public.journal_entries where user_id = p_user) else null end;
$$;
revoke execute on function public.journal_count(uuid) from public, anon;
grant execute on function public.journal_count(uuid) to authenticated;

-- ---------- กำแพงกำลังใจ ----------
create table public.wall_posts (
  id          uuid primary key default gen_random_uuid(),
  author      uuid references public.profiles(id) on delete cascade,  -- ลบบัญชี = ลบโพสต์ด้วย
  text        text not null check (char_length(text) between 1 and 280),
  reply_to    uuid references public.wall_posts(id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending','published','removed')),
  from_admin  boolean not null default false,
  created_at  timestamptz not null default now(),
  moderated_at timestamptz,
  moderated_by uuid
);
create index wall_posts_status_idx on public.wall_posts(status, created_at desc);
alter table public.wall_posts enable row level security;
-- ทุกคนเห็นโพสต์ที่อนุมัติแล้ว เจ้าของเห็นโพสต์ของตัวเอง แอดมินเห็นทั้งหมด
create policy "wall: read published" on public.wall_posts for select to anon, authenticated using (status = 'published');
create policy "wall: read own or admin" on public.wall_posts for select to authenticated using (author = (select auth.uid()) or public.is_admin());
-- สมาชิกโพสต์ได้เฉพาะสถานะรอตรวจ และอ้างเป็นแอดมินไม่ได้
create policy "wall: member insert" on public.wall_posts for insert to authenticated
  with check (author = auth.uid() and status = 'pending' and from_admin = false);
create policy "wall: admin all" on public.wall_posts for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table public.wall_hearts (
  post_id     uuid not null references public.wall_posts(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.wall_hearts enable row level security;
create policy "hearts: own" on public.wall_hearts for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "hearts: admin read" on public.wall_hearts for select to authenticated using (public.is_admin());

-- จำนวนกำลังใจต่อโพสต์ที่เผยแพร่แล้ว (ไม่เปิดเผยว่าใครกด)
-- เป็นฟังก์ชัน security definer แทน view (view ข้าม RLS โดยไม่ตั้งใจ) คืนเฉพาะ (post_id, hearts)
-- ผู้เยี่ยมชมที่ไม่ล็อกอินก็เห็นจำนวนบนกำแพงได้ จึงให้ anon เรียกได้
create or replace function public.wall_heart_counts() returns table (post_id uuid, hearts integer)
language sql stable security definer set search_path = public as $$
  select h.post_id, count(*)::int
    from public.wall_hearts h join public.wall_posts p on p.id = h.post_id
   where p.status = 'published'
   group by h.post_id;
$$;
revoke execute on function public.wall_heart_counts() from public;
grant execute on function public.wall_heart_counts() to anon, authenticated;

-- ---------- เนื้อหาหน้าเว็บ (แก้จากหน้าแอดมิน) ----------
create table public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null, subtitle text, image_url text, link text not null default 'free-one',
  sort integer not null unique, start_date date, end_date date, active boolean not null default true
);
create table public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null, slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  cover_url text, excerpt text, body text not null default '',
  status text not null default 'draft' check (status in ('draft','published')),
  updated_at timestamptz not null default now()
);
create table public.decks (
  id uuid primary key default gen_random_uuid(),
  name text not null, is_base boolean not null default false, active boolean not null default false,
  cards jsonb not null default '{}',   -- { "<card id>": { th, en, up, rev, extraTitle, extraText, img } } เฉพาะที่แก้
  created_at timestamptz not null default now()
);
create unique index decks_one_active on public.decks(active) where active;
create table public.card_backs (
  id uuid primary key default gen_random_uuid(),
  name text not null, image_url text, active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index backs_one_active on public.card_backs(active) where active;
create table public.settings (key text primary key, value jsonb not null);
insert into public.settings values ('extra_only_upright', 'true'), ('free_daily', '1');

alter table public.banners enable row level security;
alter table public.articles enable row level security;
alter table public.decks enable row level security;
alter table public.card_backs enable row level security;
alter table public.settings enable row level security;
create policy "banners: public read" on public.banners for select to anon, authenticated using (active);
create policy "articles: public read" on public.articles for select to anon, authenticated using (status = 'published');
create policy "decks: public read active" on public.decks for select to anon, authenticated using (active);
create policy "backs: public read active" on public.card_backs for select to anon, authenticated using (active);
create policy "settings: public read" on public.settings for select using (true);
create policy "banners: admin write" on public.banners for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "articles: admin write" on public.articles for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "decks: admin write" on public.decks for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "backs: admin write" on public.card_backs for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "settings: admin write" on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- บันทึกการแก้ไขของแอดมิน ----------
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid default auth.uid(),
  action text not null
);
alter table public.audit_log enable row level security;
create policy "audit: admin read" on public.audit_log for select to authenticated using (public.is_admin());
create policy "audit: admin insert" on public.audit_log for insert to authenticated with check (public.is_admin());

-- ---------- ที่เก็บภาพ (หน้าไพ่ หลังไพ่ แบนเนอร์ ปกบทความ) ----------
insert into storage.buckets (id, name, public) values ('site-images', 'site-images', true) on conflict do nothing;
create policy "site-images: public read" on storage.objects for select using (bucket_id = 'site-images');
create policy "site-images: admin write" on storage.objects for insert to authenticated with check (bucket_id = 'site-images' and public.is_admin());
create policy "site-images: admin update" on storage.objects for update to authenticated using (bucket_id = 'site-images' and public.is_admin());
create policy "site-images: admin delete" on storage.objects for delete to authenticated using (bucket_id = 'site-images' and public.is_admin());

-- =====================================================================
-- ตั้งแอดมินคนแรก (รันเองหลังสมัครบัญชีของคุณบนเว็บแล้ว):
--   update public.profiles set role = 'admin' where email = 'อีเมลของคุณ';
-- =====================================================================

-- แอดมินเปลี่ยนสถานะบัญชีสมาชิก (ระงับ/ใช้งาน) ผ่านฟังก์ชันนี้ เพราะคอลัมน์ status แก้ตรงจากเบราว์เซอร์ไม่ได้
create or replace function public.admin_set_member_status(p_user uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'ต้องเป็นแอดมิน'; end if;
  if p_status not in ('active','suspended') then raise exception 'สถานะไม่ถูกต้อง'; end if;
  update public.profiles set status = p_status where id = p_user;
  insert into public.audit_log(action) values ('เปลี่ยนสถานะสมาชิก ' || p_user || ' เป็น ' || p_status);
end $$;
revoke execute on function public.admin_set_member_status(uuid, text) from public, anon;
grant execute on function public.admin_set_member_status(uuid, text) to authenticated;

-- แอดมินแจกแพ็กเกจ (เช่น ชดเชยลูกค้า) ตาราง packs เขียนตรงจากเบราว์เซอร์ไม่ได้ จึงต้องผ่านฟังก์ชันนี้
create or replace function public.admin_grant_pack(p_user uuid, p_product text, p_four integer, p_celtic integer, p_expire timestamptz, p_note text)
returns public.packs
language plpgsql security definer set search_path = public as $$
declare pr public.products; k public.packs;
begin
  if not public.is_admin() then raise exception 'ต้องเป็นแอดมิน'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'ไม่พบสมาชิก'; end if;
  select * into pr from public.products where id = p_product;
  if not found then raise exception 'ไม่พบสินค้า'; end if;
  if p_four is null or p_celtic is null or p_four < 0 or p_celtic < 0 or p_four + p_celtic = 0 or p_four > 100 or p_celtic > 100 then
    raise exception 'จำนวนสิทธิ์ไม่ถูกต้อง'; end if;
  if p_expire is null or p_expire <= now() or p_expire > now() + interval '730 days' then raise exception 'วันหมดอายุไม่ถูกต้อง'; end if;
  if char_length(coalesce(trim(p_note), '')) = 0 or char_length(p_note) > 200 then raise exception 'กรุณาระบุเหตุผล (ไม่เกิน 200 ตัวอักษร)'; end if;
  insert into public.packs (user_id, product_id, name, quota_four, quota_celtic, start_at, expire_at, source, note)
  values (p_user, pr.id, pr.name, p_four, p_celtic, now(), p_expire, 'admin', trim(p_note))
  returning * into k;
  insert into public.audit_log(action) values ('แจกแพ็กเกจ ' || k.id || ' (' || pr.name || ' ไพ่ 4 ใบ ' || p_four || ' เซลติก ' || p_celtic || ') ให้ ' || p_user || ': ' || trim(p_note));
  return k;
end $$;
revoke execute on function public.admin_grant_pack(uuid, text, integer, integer, timestamptz, text) from public, anon;
grant execute on function public.admin_grant_pack(uuid, text, integer, integer, timestamptz, text) to authenticated;

-- แอดมินยกเลิกแพ็กเกจ (เช่น หลังคืนเงิน) สิทธิ์ที่เหลือใช้ไม่ได้ทันที
create or replace function public.admin_revoke_pack(p_pack uuid, p_reason text) returns public.packs
language plpgsql security definer set search_path = public as $$
declare k public.packs;
begin
  if not public.is_admin() then raise exception 'ต้องเป็นแอดมิน'; end if;
  if char_length(coalesce(trim(p_reason), '')) = 0 or char_length(p_reason) > 200 then raise exception 'กรุณาระบุเหตุผล (ไม่เกิน 200 ตัวอักษร)'; end if;
  select * into k from public.packs where id = p_pack for update;
  if not found then raise exception 'ไม่พบแพ็กเกจ'; end if;
  if k.revoked then raise exception 'แพ็กเกจนี้ถูกยกเลิกไปแล้ว'; end if;
  update public.packs set revoked = true, note = concat_ws(' | ', note, 'ยกเลิก: ' || trim(p_reason)) where id = p_pack returning * into k;
  insert into public.audit_log(action) values ('ยกเลิกแพ็กเกจ ' || k.id || ' ของ ' || k.user_id || ': ' || trim(p_reason));
  return k;
end $$;
revoke execute on function public.admin_revoke_pack(uuid, text) from public, anon;
grant execute on function public.admin_revoke_pack(uuid, text) to authenticated;
