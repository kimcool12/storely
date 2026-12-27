-- Every statement is safe to run again; the server applies this on start.
create table if not exists users (
  id                 uuid primary key default gen_random_uuid(),
  email              text not null,
  password_hash      text not null,
  full_name          text not null default '',
  plan               text not null default 'free' check (plan in ('free','pro','business')),
  plan_expires_at    timestamptz,
  expiry_reminded_at timestamptz,
  created_at         timestamptz not null default now()
);
create unique index if not exists users_email_idx on users (lower(email));

create table if not exists sessions (
  token_hash bytea primary key,
  user_id    uuid not null references users on delete cascade,
  expires_at timestamptz not null
);

-- a sign-up or password reset waiting for its emailed code
create table if not exists email_codes (
  token_hash    bytea primary key,
  purpose       text not null check (purpose in ('signup','reset')),
  email         text not null,
  full_name     text not null default '',
  password_hash text not null default '',
  user_id       uuid references users on delete cascade,
  code_hash     bytea not null,
  attempts      int not null default 0,
  sends         int not null default 1,
  sent_at       timestamptz not null default now(),
  expires_at    timestamptz not null
);

create table if not exists stores (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references users on delete cascade,
  name            text not null,
  slug            text not null unique,
  category        text not null,
  city            text not null,
  whatsapp_number text not null,
  delivery_fee    bigint not null default 0 check (delivery_fee >= 0),
  verified        boolean not null default false,
  brand_color     text,
  logo_url        text,
  greeting        text,
  created_at      timestamptz not null default now()
);
create index if not exists stores_owner_idx on stores (owner_id, created_at);

create table if not exists products (
  id          bigint generated always as identity primary key,
  store_id    uuid not null references stores on delete cascade,
  name        text not null,
  price       bigint not null check (price > 0),
  category    text not null default '',
  description text not null default '',
  image_url   text not null default '',
  available   boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists products_store_idx on products (store_id, created_at, id);

create table if not exists orders (
  id                 bigint generated always as identity (start with 1000) primary key,
  store_id           uuid not null references stores on delete cascade,
  token              text not null,
  buyer_name         text not null,
  buyer_phone        text not null,
  buyer_address      text not null,
  payment            text not null check (payment in ('delivery','transfer')),
  delivery_fee       bigint not null,
  total              bigint not null,
  status             text not null default 'new' check (status in ('new','confirmed','delivered')),
  created_at         timestamptz not null default now(),
  delivered_at       timestamptz,
  buyer_confirmed_at timestamptz
);
create index if not exists orders_store_idx on orders (store_id, created_at desc);

create table if not exists order_items (
  order_id   bigint not null references orders on delete cascade,
  product_id bigint not null,
  name       text not null,
  price      bigint not null,
  qty        int not null check (qty between 1 and 99)
);
create index if not exists order_items_order_idx on order_items (order_id);

create table if not exists reviews (
  id            bigint generated always as identity primary key,
  store_id      uuid not null references stores on delete cascade,
  order_id      bigint not null unique references orders on delete cascade,
  reviewer_name text not null,
  rating        int not null check (rating between 1 and 5),
  text          text not null default '',
  photo_url     text not null default '',
  reply         text not null default '',
  created_at    timestamptz not null default now()
);
create index if not exists reviews_store_idx on reviews (store_id, created_at desc);

create table if not exists notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references users on delete cascade,
  title      text not null,
  body       text not null,
  link       text not null default '',
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

create table if not exists payments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users on delete cascade,
  plan        text not null,
  months      int not null,
  amount      bigint not null,
  checkout_id text unique,
  status      text not null default 'pending' check (status in ('pending','paid','failed')),
  created_at  timestamptz not null default now(),
  paid_at     timestamptz
);


create table if not exists bot_sessions (
  wa_id        text primary key,
  data         jsonb not null,
  last_inbound timestamptz not null default now()
);

create table if not exists bot_messages (
  id          text primary key,
  received_at timestamptz not null default now()
);

create table if not exists bot_orders (
  ref        text primary key,
  wa_id      text not null,
  created_at timestamptz not null default now()
);
create index if not exists bot_orders_wa_idx on bot_orders (wa_id, created_at desc);

-- a seller's own WhatsApp number, once they have proved the account is theirs
alter table users add column if not exists wa_id text;
create unique index if not exists users_wa_idx on users (wa_id);
alter table email_codes drop constraint if exists email_codes_purpose_check;
alter table email_codes add constraint email_codes_purpose_check check (purpose in ('signup','reset','whatsapp'));

-- how a paid store's own website looks
alter table stores add column if not exists theme jsonb not null default '{}';

-- ---- running the platform ----
alter table stores add column if not exists suspended boolean not null default false;
alter table products add column if not exists hidden boolean not null default false;
alter table reviews add column if not exists hidden boolean not null default false;

-- a buyer saying a product or review should not be there
create table if not exists reports (
  id         bigint generated always as identity primary key,
  kind       text not null check (kind in ('product','review')),
  item_id    bigint not null,
  store_id   uuid not null references stores on delete cascade,
  reason     text not null,
  created_at timestamptz not null default now()
);
create index if not exists reports_item_idx on reports (kind, item_id);

create table if not exists store_visits (
  store_id uuid not null references stores on delete cascade,
  day      date not null default current_date,
  visits   int not null default 1,
  primary key (store_id, day)
);

create table if not exists admin_log (
  id          bigint generated always as identity primary key,
  admin_email text not null,
  action      text not null,
  item        text not null,
  created_at  timestamptz not null default now()
);
