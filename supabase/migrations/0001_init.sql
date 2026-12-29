-- tables, views and rules of the app
-- totals are never stored, they are calculated from quotes and payments

-- one row with all rates and rules
create table settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null
);

-- products shown on the public page
create table products (
  id serial primary key,
  slug text not null unique,
  name text not null,
  family text not null check (family in ('cute','frames','desk','custom')),
  spec text not null default '',
  price numeric(12,2) check (price >= 0),
  price_from boolean not null default false,
  price_unit text not null default '',
  badge text not null default '',
  photo text,
  active boolean not null default true,
  sort int not null default 0
);

-- one row per customer
create table clients (
  id serial primary key,
  name text not null check (length(trim(name)) > 0),
  contact text not null default '',
  organization text not null default '',
  type text not null default 'Individual',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- answers from the public quote form
create table requests (
  id serial primary key,
  name text not null,
  contact text not null,
  description text not null,
  product text not null default '',
  quantity int not null default 1 check (quantity > 0),
  details text not null default '',
  needed_by date,
  delivery text not null default 'Not sure yet',
  files jsonb not null default '[]',
  status text not null default 'new' check (status in ('new','accepted','declined')),
  created_at timestamptz not null default now()
);

-- one row per client project, token is the private link code
create table orders (
  id serial primary key,
  code text generated always as ('NTH-' || case when id < 1000 then lpad(id::text, 3, '0') else id::text end) stored unique,
  token text not null unique check (length(token) >= 32),
  client_id int not null references clients(id),
  request_id int unique references requests(id),
  name text not null,
  description text not null default '',
  start_date date not null default (now() at time zone 'Asia/Manila')::date,
  due_date date,
  design text not null default 'pending' check (design in ('pending','approved','not_required')),
  stage text not null default 'preparing'
    check (stage in ('preparing','printing','finishing','quality_check','ready','delivered','cancelled')),
  delivery_method text not null default 'Not sure yet',
  delivered_on date,
  delivery_note text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- every quote version of an order
create table quotes (
  id serial primary key,
  order_id int not null references orders(id),
  version int not null check (version > 0),
  -- [{product, quantity, hours, grams, filament, orderType, unitPrice, baseCost}]
  items jsonb not null,
  extra_charge numeric(12,2) not null default 0 check (extra_charge >= 0),
  packaging_cost numeric(12,2) not null default 0 check (packaging_cost >= 0),
  amount numeric(12,2) not null check (amount > 0),
  cost numeric(12,2) not null check (cost >= 0),
  dp_rate numeric(4,3) not null check (dp_rate between 0 and 1),
  note text not null default '',
  valid_until date,
  status text not null default 'sent'
    check (status in ('sent','changes_requested','approved','superseded')),
  client_message text not null default '',
  approved_at timestamptz,
  approved_via text check (approved_via in ('client link','partner')),
  created_at timestamptz not null default now(),
  unique (order_id, version)
);
-- only one approved quote per order
create unique index one_approved_quote on quotes(order_id) where status = 'approved';

-- payments and refunds
create table payments (
  id serial primary key,
  order_id int not null references orders(id),
  paid_on date not null,
  kind text not null check (kind in ('Payment','Refund')),
  method text not null,
  -- refunds are negative so a simple sum gives the total paid
  amount numeric(12,2) not null check (amount <> 0 and (kind = 'Refund') = (amount < 0)),
  reference text not null default '',
  recorded_by text not null default '',
  created_at timestamptz not null default now()
);
create index on payments(order_id);
create index on orders(client_id);

-- orders with client, totals and print check
create view order_summary with (security_invoker = true) as
select o.*, c.name as client_name, c.contact as client_contact,
  q.id as quote_id, q.version as quote_version,
  coalesce(q.amount, 0) as amount,
  coalesce(q.cost, 0) as cost,
  round(coalesce(q.amount * q.dp_rate, 0), 2) as required_dp,
  coalesce(p.paid, 0) as paid,
  coalesce(q.amount, 0) - coalesce(p.paid, 0) as balance,
  l.status as latest_quote_status,
  (q.id is not null
    and coalesce(p.paid, 0) >= round(q.amount * q.dp_rate, 2)
    and o.design in ('approved','not_required')) as can_print
from orders o
join clients c on c.id = o.client_id
left join quotes q on q.order_id = o.id and q.status = 'approved'
left join lateral (select sum(amount) as paid from payments where order_id = o.id) p on true
left join lateral (select status from quotes where order_id = o.id order by version desc limit 1) l on true;

-- blocks printing without an approved quote, the down payment and a cleared design
create function guard_printing() returns trigger language plpgsql as $$
declare ok boolean;
begin
  if new.stage in ('preparing','cancelled') then return new; end if;
  if tg_op = 'UPDATE' and old.stage not in ('preparing','cancelled') then return new; end if;
  select q.id is not null
     and coalesce((select sum(amount) from payments where order_id = new.id), 0) >= round(q.amount * q.dp_rate, 2)
     and new.design in ('approved','not_required')
    into ok from quotes q where q.order_id = new.id and q.status = 'approved';
  if not coalesce(ok, false) then
    raise exception 'PRINT_LOCKED' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard_printing before insert or update of stage on orders
  for each row execute function guard_printing();

-- keeps quote history, only the status, client message and approval can change
create function guard_quote_history() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'QUOTE_HISTORY_LOCKED'; end if;
  if (new.order_id, new.version, new.items, new.extra_charge, new.packaging_cost, new.amount, new.cost, new.dp_rate, new.note, new.valid_until)
     is distinct from
     (old.order_id, old.version, old.items, old.extra_charge, old.packaging_cost, old.amount, old.cost, old.dp_rate, old.note, old.valid_until)
  then raise exception 'QUOTE_HISTORY_LOCKED'; end if;
  return new;
end $$;
create trigger guard_quote_history before update or delete on quotes
  for each row execute function guard_quote_history();

-- closes the Supabase public API
-- only the app server can read these tables
alter table settings enable row level security;
alter table products enable row level security;
alter table clients enable row level security;
alter table requests enable row level security;
alter table orders enable row level security;
alter table quotes enable row level security;
alter table payments enable row level security;
