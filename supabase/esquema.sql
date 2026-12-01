-- Cuadra 2.0 · base de datos en Supabase
--
-- Pégalo entero en Supabase → SQL Editor → New query y pulsa Run.
-- Se puede ejecutar más de una vez sin problema:
--   · si vienes de la versión anterior, añade lo que falta y conserva tus datos;
--   · si es un proyecto nuevo, lo crea todo.
-- La versión anterior de la app sigue funcionando después de ejecutarlo.

-- ---------- Partidas del presupuesto ----------
create table if not exists public.partidas (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null,
  categoria text not null default 'Otros',
  importe numeric(12, 2) not null default 0,
  frecuencia text not null default 'Mensual',
  orden integer not null default 0,
  activa boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.partidas enable row level security;
alter table public.partidas add column if not exists recibo boolean not null default false;
alter table public.partidas add column if not exists icono text not null default 'paquete';
-- 2.1: mes del próximo cobro de un recibo no mensual ("2027-06")
alter table public.partidas add column if not exists cobro_ancla text;
-- «Meses concretos»: en qué meses cobra y cuánto cada uno ([{"mes": 3, "importe": 25}, …])
alter table public.partidas add column if not exists calendario jsonb;
-- La versión antigua podía limitar la frecuencia a Mensual…Anual: se quita esa
-- regla para que se pueda guardar «Meses concretos» (la app ya lo valida)
do $$
declare
  r record;
begin
  for r in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public' and rel.relname = 'partidas' and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%frecuencia%'
  loop
    execute format('alter table public.partidas drop constraint %I', r.conname);
  end loop;
end
$$;

-- ---------- Objetivos de ahorro ----------
create table if not exists public.objetivos (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null,
  meta numeric(12, 2) not null default 0,
  fecha text,                       -- mes objetivo, "2027-03"
  icono text not null default 'hucha',
  creado timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.objetivos enable row level security;

-- ---------- Movimientos (gastos, ingresos y ahorro) ----------
create table if not exists public.movimientos (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha date not null,
  importe numeric(12, 2) not null,
  partida_id uuid,
  concepto text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.movimientos enable row level security;
alter table public.movimientos add column if not exists tipo text not null default 'gasto';
alter table public.movimientos add column if not exists objetivo_id uuid;
alter table public.movimientos add column if not exists creado timestamptz not null default now();
-- 2.1: gasto pagado desde la hucha ↔ su retirada (cada uno apunta al otro)
alter table public.movimientos add column if not exists enlace uuid;
-- Mes al que cuenta si no es el de la fecha (el gasto del 30 de noviembre con la
-- nómina de diciembre ya ingresada cuenta para diciembre)
alter table public.movimientos add column if not exists mes text;
-- Los ingresos y el ahorro no llevan partida
alter table public.movimientos alter column partida_id drop not null;
create index if not exists movimientos_usuario_fecha on public.movimientos (user_id, fecha);

-- ---------- Sueldo de cada mes ----------
create table if not exists public.meses (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mes text not null,                -- "2026-11"
  sueldo numeric(12, 2) not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, mes)
);
alter table public.meses enable row level security;
-- Día en que entró la nómina (la que llega a final de mes cuenta para el siguiente)
alter table public.meses add column if not exists ingresada date;

-- ---------- Escenarios del simulador ----------
create table if not exists public.simulaciones (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null default 'Escenario',
  datos jsonb not null default '{}'::jsonb,   -- sueldo, partidas, gastos puntuales…
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.simulaciones enable row level security;

-- ---------- Ajustes ----------
create table if not exists public.ajustes (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  sueldo numeric(12, 2),            -- último sueldo usado (sugerencia para el mes siguiente)
  updated_at timestamptz not null default now()
);
alter table public.ajustes enable row level security;
alter table public.ajustes add column if not exists nombre text not null default '';
-- Configuración de la nómina: importe, día de corte y pagas extra
alter table public.ajustes add column if not exists nomina jsonb;

-- ---------- Cuaderno del coche ----------
create table if not exists public.vehiculos (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null default 'Mi coche',
  combustible text not null default 'gasolina',     -- gasolina, diesel, hibrido o electrico
  km_iniciales integer not null default 0,
  partida_combustible uuid,                         -- partidas donde se apuntan sus gastos
  partida_mantenimiento uuid,
  activo boolean not null default true,
  creado timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Ficha del vehículo (opcional)
alter table public.vehiculos add column if not exists marca text not null default '';
alter table public.vehiculos add column if not exists modelo text not null default '';
alter table public.vehiculos add column if not exists matricula text not null default '';
alter table public.vehiculos add column if not exists anio integer;

create table if not exists public.repostajes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehiculo_id uuid not null,
  fecha date not null,
  km integer not null,                              -- cuentakilómetros
  litros numeric(10, 2) not null,
  importe numeric(12, 2) not null,
  lleno boolean not null default true,
  gasolinera text not null default '',
  movimiento_id uuid,                               -- el gasto enlazado
  updated_at timestamptz not null default now()
);
create index if not exists repostajes_usuario_vehiculo on public.repostajes (user_id, vehiculo_id, fecha);

create table if not exists public.mantenimientos (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehiculo_id uuid not null,
  fecha date not null,
  km integer,
  tipo text not null default 'otro',                -- revision, itv, aceite, neumaticos, reparacion u otro
  importe numeric(12, 2) not null,
  taller text not null default '',
  notas text not null default '',
  movimiento_id uuid,
  updated_at timestamptz not null default now()
);

create table if not exists public.recordatorios (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehiculo_id uuid not null,
  tipo text not null default 'otro',                -- itv, revision, seguro, impuesto, aceite u otro
  nota text not null default '',
  proxima_fecha date,
  proximos_km integer,
  repetir_meses integer,
  repetir_km integer,
  updated_at timestamptz not null default now()
);

-- Partidas «del coche» (seguro, impuesto…) y qué parte es suya
alter table public.partidas add column if not exists vehiculo_id uuid;
alter table public.partidas add column if not exists pct_coche smallint;

-- ---------- Préstamos (van enganchados a su partida) ----------
create table if not exists public.prestamos (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null default 'Préstamo',
  partida_id uuid,                                  -- la partida donde se paga la cuota
  capital numeric(14, 2) not null,
  interes numeric(7, 3) not null default 0,         -- TIN anual en %
  cuotas integer not null,                          -- número de cuotas mensuales
  primera_cuota date not null,
  variable boolean not null default false,
  revisiones jsonb not null default '[]'::jsonb,    -- [{ desde: "2027-01", interes: 3.2 }]
  cuadres jsonb not null default '[]'::jsonb,       -- [{ fecha: "2027-05-10", pendiente: 8000 }]
  creado timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Seguridad: cada persona solo ve y cambia lo suyo ----------
do $$
declare
  t text;
begin
  foreach t in array array['partidas', 'objetivos', 'movimientos', 'meses', 'simulaciones', 'ajustes', 'vehiculos', 'repostajes', 'mantenimientos', 'recordatorios', 'prestamos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    -- Solo se crea la regla si la tabla no tenía ninguna (la versión anterior ya trae las suyas)
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t) then
      execute format(
        'create policy "solo_lo_mio" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
        t
      );
    end if;
  end loop;
end
$$;

-- Que la API vea las columnas y tablas nuevas al momento
notify pgrst, 'reload schema';
