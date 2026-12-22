-- Striparna Stripolis database. Safe to run more than once.

create table if not exists suppliers (
  id serial primary key,
  name text not null,
  email text not null default '',
  phone text not null default '',
  notes text not null default '',
  lead_days int not null default 14,
  created_at timestamptz not null default now()
);

create table if not exists products (
  id serial primary key,
  slug text not null unique,
  author text not null default '',
  title text not null,
  price_cents int not null,
  lang text not null default 'en',          -- edition language: sl | en | -
  kind text not null default 'comic',       -- comic | kids | merch
  badge text not null default '',           -- new | signed | award | nominee | set
  description_sl text not null default '',
  description_en text not null default '',
  image_url text not null default '',
  stock int not null default 0,
  min_stock int not null default 1,
  supplier_id int references suppliers(id) on delete set null,
  online boolean not null default true,
  featured boolean not null default false,
  on_order int not null default 0,          -- copies ordered from supplier, not yet received
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists orders (
  id serial primary key,
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  phone text not null default '',
  lang text not null default 'sl',
  shipping text not null default 'pickup',  -- pickup | post
  address text not null default '',
  note text not null default '',
  payment text not null default 'later',    -- later | stripe
  status text not null default 'new',       -- pending_payment | new | paid | ready | done | cancelled
  total_cents int not null default 0,
  stripe_session text
);

create table if not exists order_items (
  id serial primary key,
  order_id int not null references orders(id) on delete cascade,
  product_id int references products(id) on delete set null,
  title text not null,
  qty int not null,
  price_cents int not null
);

create table if not exists requests (
  id serial primary key,
  created_at timestamptz not null default now(),
  contact text not null default '',
  what text not null,
  source text not null default 'web',       -- web | shop
  supplier_id int references suppliers(id) on delete set null,
  status text not null default 'open'       -- open | ordered | arrived | closed
);

create table if not exists purchase_orders (
  id serial primary key,
  supplier_id int references suppliers(id) on delete set null,
  created_at timestamptz not null default now(),
  status text not null default 'ordered',   -- ordered | received
  lines jsonb not null default '[]'         -- [{product_id?, request_id?, title, qty}]
);

create table if not exists hours (
  dow int primary key,                      -- 0 = Monday ... 6 = Sunday
  is_open boolean not null default false,
  opens text not null default '10:00',
  closes text not null default '18:00',
  staff text not null default ''
);
-- Lunch break inside a day (Marc, 12 Dec: Saturday 13:00–14:00). Empty = no break.
alter table hours add column if not exists break_from text not null default '';
alter table hours add column if not exists break_to text not null default '';

create table if not exists closures (
  day date primary key,
  note text not null default ''
);

create table if not exists tasks (
  id serial primary key,
  text text not null,
  area text not null default 'General',
  due date,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists posts (
  id serial primary key,
  day date not null,
  channel text not null default 'Instagram',
  text text not null,
  status text not null default 'idea',      -- idea | ready | posted
  product_id int references products(id) on delete set null
);

create table if not exists subscribers (
  email text primary key,
  lang text not null default 'sl',
  created_at timestamptz not null default now()
);
-- Newsletter lists (12 Dec): new comics and/or events. Existing and plain signups get both.
alter table subscribers add column if not exists comics boolean not null default true;
alter table subscribers add column if not exists events boolean not null default true;

create table if not exists settings (
  key text primary key,
  value jsonb not null
);

-- Dec 2026: in-shop sales, marketing campaigns
alter table orders add column if not exists channel text not null default 'web';   -- web | shop
create table if not exists campaigns (
  id serial primary key,
  name text not null,
  goal text not null default '',
  starts date not null default current_date,
  ends date,
  created_at timestamptz not null default now()
);
alter table posts add column if not exists campaign_id int references campaigns(id) on delete set null;

-- Dec 2026: supplier terms, order carts, accounts
alter table suppliers add column if not exists discount_pct int not null default 30;       -- trade discount off the cover price, %
alter table products add column if not exists cost_cents int;                              -- what we pay; empty = price minus supplier discount
alter table products add column if not exists cost_est_cents int;                          -- estimated cost (Pinceel price − 36 %), hidden; a real cost_cents wins
alter table products add column if not exists isbn text not null default '';
alter table purchase_orders add column if not exists sent_at timestamptz;                  -- status: draft | ordered | received
alter table purchase_orders add column if not exists received_at timestamptz;
alter table products add column if not exists price_tbc boolean not null default false;     -- price is an estimate, check the cover
alter table products add column if not exists hero_rank int;                                 -- 1–4: the covers in the home page hero

-- Money going out: everything the shop pays for (stock, rent, postage, ads…). Amounts include VAT.
create table if not exists expenses (
  id serial primary key,
  day date not null default current_date,
  category text not null default 'other',   -- see lib/finance.ts CATEGORIES
  note text not null default '',
  amount_cents int not null,
  paid_by text not null default 'card',     -- cash | card | bank
  supplier_id int references suppliers(id) on delete set null,
  who text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists expenses_day on expenses (day);

-- money that comes in but is not a sale (grants, festivals, workshops…)
create table if not exists income (
  id serial primary key,
  day date not null default current_date,
  source text not null default 'other',
  note text not null default '',
  amount_cents int not null,
  paid_to text not null default 'bank',     -- cash | bank
  who text not null default '',
  created_at timestamptz not null default now()
);
-- counted cash in the till / bank balance read from the bank app
create table if not exists balances (
  id serial primary key,
  day date not null default current_date,
  kind text not null,                       -- cash | bank
  amount_cents int not null,
  who text not null default '',
  created_at timestamptz not null default now()
);
alter table purchase_orders add column if not exists expense_id int;

-- a supplier invoice = a box on its way (Pinceel)
create table if not exists boxes (
  id serial primary key,
  supplier text not null default 'Pinceel',
  doc_no text not null default '',
  invoice_date date,
  due_date date,
  total_cents int not null default 0,
  transport_cents int not null default 0,
  lines jsonb not null default '[]',        -- [{isbn,title,qty,sp_cents,disc_pct,net_cents,unit_cost,got?,product_id?}]
  status text not null default 'coming',    -- coming | arrived
  arrived_at timestamptz,
  paid_at timestamptz,
  who text not null default '',
  created_at timestamptz not null default now()
);
alter table boxes add column if not exists ai_note text not null default '';

-- photos uploaded from the admin (served at /img/p/<product id>)
create table if not exists product_images (
  product_id int primary key references products(id) on delete cascade,
  mime text not null default 'image/jpeg',
  data bytea not null,
  updated_at timestamptz not null default now()
);
alter table products add column if not exists cover_search text not null default '';   -- 'none' = searched online, nothing found
alter table products add column if not exists reviewed boolean not null default false;  -- web listing checked by a person (Online stock)

-- Dec 10 2026: postage by weight. weight_g null = unknown (checkout assumes 600 g).
alter table products add column if not exists pages int;
alter table products add column if not exists weight_g int;
alter table products add column if not exists weight_src text not null default '';   -- '' | estimate | openlibrary | manual
alter table products add column if not exists weight_checked boolean not null default false;
alter table products add column if not exists lookup_at timestamptz;                -- last "✨ fill in" search (sources): it is not repeated blindly
-- Dec 11 2026 (Marc): publisher of each book, and the shop's own editions ("de la casa": published by Stripolis / Striparna),
-- for a future "our own editions" section.
alter table products add column if not exists publisher text not null default '';
alter table products add column if not exists house boolean not null default false;
alter table orders add column if not exists shipping_cents int not null default 0;
alter table orders add column if not exists parcel_g int;
-- Has this order taken its copies off the shelf? Makes taking / putting back stock happen exactly once (double clicks, webhooks).
alter table orders add column if not exists stock_taken boolean not null default false;
-- Titles a paid web order could not get because the last copy was already gone (sold in the shop meanwhile).
alter table orders add column if not exists short text not null default '';

-- Dec 12 2026: shop events (concerts, workshops, author talks, weekly open mic…), for the weekly newsletter.
-- weekly = repeats every week on the weekday of `day`, until `until` (null = no end).
create table if not exists events (
  id serial primary key,
  day date not null,
  time text not null default '',
  title_sl text not null default '',
  title_en text not null default '',
  body_sl text not null default '',
  body_en text not null default '',
  weekly boolean not null default false,
  until date,
  image_mime text,
  image bytea,
  image_v bigint not null default 0,
  created_at timestamptz not null default now()
);
-- Book Club: one event a month (first Monday) with its comic; that comic is also the comic of the month.
alter table events add column if not exists kind text not null default '';   -- '' | club
alter table events add column if not exists product_id int references products(id) on delete set null;
-- Dec 12 2026 (Marc): events repeat weekly, every other week or monthly (same weekday, e.g. 2nd Wednesday).
alter table events add column if not exists repeat text not null default '';   -- '' | weekly | biweekly | monthly
update events set repeat = 'weekly' where weekly and repeat = '';
-- Book of the Month: featured on the website and read at the Book Club (first Monday of the month).
-- why_sl / why_en are written by the team, never generated.
create table if not exists book_of_month (
  month date primary key,                    -- first day of the month
  product_id int references products(id) on delete set null,
  why_sl text not null default '',
  why_en text not null default '',
  club_time text not null default '19:00',
  updated_at timestamptz not null default now()
);

alter table subscribers add column if not exists kids boolean not null default false;   -- SL-only list: comics for kids (Marc, 12 Dec)

-- Bottles (Marc, 22 Dec 2026): glasses and cocktails are poured from bottles. They sell without a stock count and
-- cost nothing at the till; a bottle's whole price counts as material the day it is marked finished.
alter table products add column if not exists poured boolean not null default false;
create table if not exists bottles (
  id serial primary key,
  name text not null,
  cost_cents integer not null default 0,
  bought_at timestamptz not null default now(),
  finished_at timestamptz
);

-- Drinks that left the stock without a sale (Marc, 22 Dec 2026: "if we drink a beer ourselves"): lowering a drink's stock
-- by hand records the difference here at its cost per unit; it counts as material that month.
create table if not exists drink_used (
  id serial primary key,
  product_id integer not null references products(id),
  qty integer not null,
  cost_cents integer not null default 0,
  at timestamptz not null default now()
);
