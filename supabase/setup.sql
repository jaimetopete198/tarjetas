-- ============================================================
-- AGENDA COMPARTIDA · Supabase (Postgres)
-- Pégalo completo en  Supabase > SQL Editor > New query > Run.
-- Se puede correr varias veces sin romper nada.
--
-- Qué garantiza:
--  · Nadie puede apartar una hora que se traslapa con otra cita o bloqueo.
--  · Los datos personales (nombre, teléfono, correo) NO se pueden leer desde
--    la web pública. Solo el dueño del perfil los ve, entrando con su cuenta.
--  · La web pública solo sabe QUÉ HORAS están ocupadas, nunca de quién.
--  · Quien pidió la cita puede verla, moverla o cancelarla con un código
--    secreto que solo vive en su teléfono.
-- ============================================================

create extension if not exists btree_gist;

-- ---------- quién administra cada perfil ----------
create table if not exists perfiles_duenos (
  user_id uuid not null references auth.users(id) on delete cascade,
  perfil  text not null check (perfil ~ '^[a-z0-9-]{2,40}$'),
  primary key (user_id, perfil)
);

-- ---------- citas ----------
create table if not exists citas (
  id         uuid primary key default gen_random_uuid(),
  perfil     text not null check (perfil ~ '^[a-z0-9-]{2,40}$'),
  codigo     text not null unique check (codigo ~ '^[A-Z0-9-]{4,12}$'),
  inicio     timestamptz not null,
  fin        timestamptz not null,
  servicio   text not null check (char_length(servicio) between 1 and 120),
  duracion   int  not null check (duracion between 5 and 480),
  nombre     text not null check (char_length(nombre) between 2 and 120),
  telefono   text not null check (char_length(telefono) between 8 and 30),
  correo     text check (correo is null or char_length(correo) <= 160),
  nota       text check (nota is null or char_length(nota) <= 500),
  estado     text not null default 'pendiente' check (estado in ('pendiente','confirmada','cancelada')),
  token_hash text not null,
  creada     timestamptz not null default now(),
  check (fin > inicio),
  exclude using gist (perfil with =, tstzrange(inicio, fin) with &&) where (estado <> 'cancelada')
);
create index if not exists citas_perfil_inicio on citas (perfil, inicio);

-- ---------- bloqueos (vacaciones, comida, junta…) ----------
create table if not exists bloqueos (
  id     uuid primary key default gen_random_uuid(),
  perfil text not null check (perfil ~ '^[a-z0-9-]{2,40}$'),
  inicio timestamptz not null,
  fin    timestamptz not null,
  motivo text check (motivo is null or char_length(motivo) <= 120),
  creada timestamptz not null default now(),
  check (fin > inicio)
);
create index if not exists bloqueos_perfil_inicio on bloqueos (perfil, inicio);

-- ---------- seguridad por filas ----------
alter table perfiles_duenos enable row level security;
alter table citas           enable row level security;
alter table bloqueos        enable row level security;
revoke all on perfiles_duenos, citas, bloqueos from anon;

create or replace function es_dueno(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles_duenos d where d.user_id = auth.uid() and d.perfil = p)
$$;

drop policy if exists dueno_ver     on perfiles_duenos;
drop policy if exists dueno_citas   on citas;
drop policy if exists dueno_bloqueo on bloqueos;
create policy dueno_ver     on perfiles_duenos for select to authenticated using (user_id = auth.uid());
create policy dueno_citas   on citas    for all to authenticated using (es_dueno(perfil)) with check (es_dueno(perfil));
create policy dueno_bloqueo on bloqueos for all to authenticated using (es_dueno(perfil)) with check (es_dueno(perfil));

-- ---------- funciones públicas (lo único que ve la web) ----------
create or replace function agenda_ocupadas(p_perfil text, p_desde timestamptz, p_hasta timestamptz)
returns table (codigo text, inicio timestamptz, fin timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_hasta - p_desde > interval '120 days' then
    raise exception 'rango demasiado largo';
  end if;
  return query
    select c.codigo, c.inicio, c.fin from citas c
     where c.perfil = p_perfil and c.estado <> 'cancelada' and c.fin > p_desde and c.inicio < p_hasta
    union all
    select null::text, b.inicio, b.fin from bloqueos b
     where b.perfil = p_perfil and b.fin > p_desde and b.inicio < p_hasta
    order by 2;
end $$;

create or replace function agenda_reservar(
  p_perfil text, p_codigo text, p_inicio timestamptz, p_duracion int, p_servicio text,
  p_nombre text, p_telefono text, p_correo text, p_nota text, p_token text)
returns json language plpgsql security definer set search_path = public as $$
declare v_fin timestamptz; v_n int;
begin
  if not exists (select 1 from perfiles_duenos d where d.perfil = p_perfil) then
    return json_build_object('ok', false, 'error', 'perfil');
  end if;
  if p_token is null or char_length(p_token) < 16 then
    return json_build_object('ok', false, 'error', 'token');
  end if;
  if p_inicio < now() then return json_build_object('ok', false, 'error', 'pasado'); end if;
  if p_inicio > now() + interval '180 days' then return json_build_object('ok', false, 'error', 'lejano'); end if;
  if p_duracion is null or p_duracion not between 5 and 480 then
    return json_build_object('ok', false, 'error', 'datos');
  end if;
  v_fin := p_inicio + make_interval(mins => p_duracion);

  select count(*) into v_n from citas c
   where c.perfil = p_perfil and c.estado <> 'cancelada' and c.fin > now()
     and regexp_replace(c.telefono, '\D', '', 'g') = regexp_replace(p_telefono, '\D', '', 'g');
  if v_n >= 3 then return json_build_object('ok', false, 'error', 'limite'); end if;

  if exists (select 1 from bloqueos b where b.perfil = p_perfil and tstzrange(b.inicio, b.fin) && tstzrange(p_inicio, v_fin)) then
    return json_build_object('ok', false, 'error', 'ocupado');
  end if;

  insert into citas (perfil, codigo, inicio, fin, servicio, duracion, nombre, telefono, correo, nota, token_hash)
  values (p_perfil, upper(p_codigo), p_inicio, v_fin, p_servicio, p_duracion, trim(p_nombre), trim(p_telefono),
          nullif(trim(coalesce(p_correo, '')), ''), nullif(trim(coalesce(p_nota, '')), ''),
          encode(sha256(convert_to(p_token, 'UTF8')), 'hex'));
  return json_build_object('ok', true, 'estado', 'pendiente');
exception
  when exclusion_violation then return json_build_object('ok', false, 'error', 'ocupado');
  when unique_violation    then return json_build_object('ok', false, 'error', 'codigo');
  when check_violation     then return json_build_object('ok', false, 'error', 'datos');
end $$;

create or replace function agenda_mia(p_codigo text, p_token text)
returns json language plpgsql stable security definer set search_path = public as $$
declare c citas;
begin
  select * into c from citas
   where codigo = upper(p_codigo) and token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if not found then return json_build_object('ok', false, 'error', 'no_encontrada'); end if;
  return json_build_object('ok', true, 'estado', c.estado, 'inicio', c.inicio, 'fin', c.fin, 'servicio', c.servicio);
end $$;

create or replace function agenda_mover(p_codigo text, p_token text, p_inicio timestamptz)
returns json language plpgsql security definer set search_path = public as $$
declare c citas; v_fin timestamptz;
begin
  select * into c from citas
   where codigo = upper(p_codigo) and estado <> 'cancelada'
     and token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
   for update;
  if not found then return json_build_object('ok', false, 'error', 'no_encontrada'); end if;
  if p_inicio < now() then return json_build_object('ok', false, 'error', 'pasado'); end if;
  if p_inicio > now() + interval '180 days' then return json_build_object('ok', false, 'error', 'lejano'); end if;
  v_fin := p_inicio + (c.fin - c.inicio);
  if exists (select 1 from bloqueos b where b.perfil = c.perfil and tstzrange(b.inicio, b.fin) && tstzrange(p_inicio, v_fin)) then
    return json_build_object('ok', false, 'error', 'ocupado');
  end if;
  update citas set inicio = p_inicio, fin = v_fin, estado = 'pendiente' where id = c.id;
  return json_build_object('ok', true, 'estado', 'pendiente');
exception
  when exclusion_violation then return json_build_object('ok', false, 'error', 'ocupado');
end $$;

create or replace function agenda_cancelar(p_codigo text, p_token text)
returns json language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  update citas set estado = 'cancelada'
   where codigo = upper(p_codigo) and estado <> 'cancelada'
     and token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
  returning id into v_id;
  if v_id is null then return json_build_object('ok', false, 'error', 'no_encontrada'); end if;
  return json_build_object('ok', true);
end $$;

revoke all on function agenda_ocupadas(text, timestamptz, timestamptz) from public;
revoke all on function agenda_reservar(text, text, timestamptz, int, text, text, text, text, text, text) from public;
revoke all on function agenda_mia(text, text) from public;
revoke all on function agenda_mover(text, text, timestamptz) from public;
revoke all on function agenda_cancelar(text, text) from public;
grant execute on function agenda_ocupadas(text, timestamptz, timestamptz) to anon, authenticated;
grant execute on function agenda_reservar(text, text, timestamptz, int, text, text, text, text, text, text) to anon, authenticated;
grant execute on function agenda_mia(text, text) to anon, authenticated;
grant execute on function agenda_mover(text, text, timestamptz) to anon, authenticated;
grant execute on function agenda_cancelar(text, text) to anon, authenticated;

-- ============================================================
-- ÚLTIMO PASO (una vez por consultorio):
-- 1) Supabase > Authentication > Users > Add user (correo y contraseña del consultorio).
-- 2) Cambia el correo y el perfil y corre esto:
--
-- insert into perfiles_duenos (user_id, perfil)
-- select id, 'martinalexei' from auth.users where email = 'correo@del-consultorio.com'
-- on conflict do nothing;
-- ============================================================
