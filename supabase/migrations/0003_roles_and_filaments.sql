-- managers and the filament list

-- one row per manager, linked to a Supabase login
-- the master is not here, MASTER_EMAIL in the configuration decides who that is
create table managers (
  user_id uuid primary key,
  email text not null unique check (email = lower(email)),
  name text not null check (length(trim(name)) > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- one row per color of a filament
create table filaments (
  id serial primary key,
  brand text not null check (length(trim(brand)) > 0),
  material text not null check (length(trim(material)) > 0),
  variant text not null check (length(trim(variant)) > 0),
  color text not null check (length(trim(color)) > 0),
  -- one code for a solid color, up to four for multicolor
  hexes text[] not null check (cardinality(hexes) between 1 and 4),
  -- true when the brand gives no exact color code
  approximate boolean not null default false,
  -- ticked when the shop has it
  available boolean not null default false,
  notes text not null default ''
);
create unique index one_filament_color on filaments
  (lower(brand), lower(material), lower(variant), lower(color));

-- closes the Supabase public API, same as the other tables
alter table managers enable row level security;
alter table filaments enable row level security;
