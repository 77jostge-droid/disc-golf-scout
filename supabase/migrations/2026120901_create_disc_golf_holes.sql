create table if not exists public.disc_golf_holes(id uuid primary key default gen_random_uuid(),course_id text not null,hole_number smallint not null check(hole_number between 1 and 36),par smallint check(par between 2 and 6),distance_m integer,tee_lat double precision,tee_lng double precision,basket_lat double precision,basket_lng double precision,fairway_geojson jsonb,data_source text not null check(data_source in ('gps_measurement','operator','openstreetmap','user_input','udisc','prototype')),source_url text,source_accuracy_m integer,notes text,created_at timestamptz default now(),unique(course_id,hole_number));
create index if not exists idx_disc_golf_holes_course on public.disc_golf_holes(course_id);
alter table public.disc_golf_holes enable row level security;
drop policy if exists "read all holes" on public.disc_golf_holes;
create policy "read all holes" on public.disc_golf_holes for select using (true);
