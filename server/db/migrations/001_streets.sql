-- Streets from OpenStreetMap and the short segments used for coverage
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

create table app.streets (
  id        serial primary key,
  osm_id    bigint not null unique,
  name      text,
  name_key  text,
  highway   text not null,
  priority  smallint not null check (priority between 1 and 3),
  geom      extensions.geometry(LineString, 4326) not null,
  length_m  double precision not null check (length_m > 0)
);
create index streets_geom_idx on app.streets using gist (geom);
create index streets_name_key_idx on app.streets (name_key);

-- Each street is cut into pieces of at most ~50 m
create table app.segments (
  id               serial primary key,
  street_id        integer not null references app.streets (id) on delete cascade,
  seq              integer not null,
  geom             extensions.geometry(LineString, 4326) not null,
  length_m         double precision not null,
  last_cleared_at  timestamptz,
  unique (street_id, seq)
);
create index segments_geom_idx on app.segments using gist (geom);
create index segments_street_idx on app.segments (street_id);
