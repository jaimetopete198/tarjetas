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
--  · Login rápido de clientes: nombre, apellido, celular y correo. La base
--    asigna el usuario (nombre + 2 primeras letras del apellido; si ya existe,
--    se añade la siguiente letra del apellido).
-- ============================================================

create extension if not exists btree_gist;

-- ---------- quién administra cada perfil ----------
create table if not exists perfiles_duenos (
  user_id uuid not null references auth.users(id) on delete cascade,
  perfil  text not null check (perfil ~ '^[a-z0-9-]{2,40}$'),
  primary key (user_id, perfil)
);

-- ---------- clientes (login rápido) ----------
create table if not exists clientes (
  id              uuid primary key default gen_random_uuid(),
  perfil          text not null check (perfil ~ '^[a-z0-9-]{2,40}$'),
  usuario         text not null check (usuario ~ '^[a-z]{2,110}[0-9]{0,3}$'),
  nombre          text not null check (char_length(nombre) between 2 and 50),
  apellido        text not null check (char_length(apellido) between 2 and 50),
  celular         text not null check (celular ~ '^[0-9]{8,15}$'),
  correo          text not null check (char_length(correo) between 5 and 160),
  clave           text not null,  -- nombre|apellido|celular|correo normalizados: reconoce a la misma persona
  token_hash      text not null,  -- el secreto de su dispositivo (solo se guarda su hash)
  fallos          int  not null default 0,
  bloqueado_hasta timestamptz,
  creado          timestamptz not null default now(),
  unique (perfil, usuario)
);
create index if not exists clientes_clave   on clientes (perfil, clave);
create index if not exists clientes_celular on clientes (perfil, celular);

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
  usuario    text,
  cliente_id uuid references clientes(id) on delete set null,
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
alter table clientes        enable row level security;  -- sin políticas: solo las funciones de abajo la tocan
revoke all on perfiles_duenos, citas, bloqueos, clientes from anon;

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

-- ---------- login rápido de clientes ----------
create or replace function sin_acentos(t text) returns text
language sql immutable set search_path = public as $$
  select translate(coalesce(t, ''),
    'áàäâãåéèëêíìïîóòöôõøúùüûñçšÁÀÄÂÃÅÉÈËÊÍÌÏÎÓÒÖÔÕØÚÙÜÛÑÇŠ',
    'aaaaaaeeeeiiiioooooouuuuncsAAAAAAEEEEIIIIOOOOOOUUUUNCS')
$$;

-- celular mexicano sin lada de país: 52 / 521 + 10 dígitos -> 10 dígitos
create or replace function norm_cel(t text) returns text
language sql immutable set search_path = public as $$
  select case when d ~ '^521[0-9]{10}$' then substr(d, 4) when d ~ '^52[0-9]{10}$' then substr(d, 3) else d end
    from (select regexp_replace(coalesce(t, ''), '\D', '', 'g') as d) x
$$;

-- n = primer nombre; l = letras del apellido (sin "de", "la", "del"… al inicio)
create or replace function usuario_partes(p_nombre text, p_apellido text, out n text, out l text)
language plpgsql immutable set search_path = public as $$
declare t text[];
begin
  n := regexp_replace(coalesce((string_to_array(btrim(regexp_replace(lower(sin_acentos(p_nombre)), '\s+', ' ', 'g')), ' '))[1], ''), '[^a-z]', '', 'g');
  t := string_to_array(btrim(regexp_replace(lower(sin_acentos(p_apellido)), '\s+', ' ', 'g')), ' ');
  while coalesce(array_length(t, 1), 0) > 1
        and t[1] in ('de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'san', 'santa', 'van', 'von', 'da', 'di', 'do', 'dos', 'das', 'le') loop
    t := t[2:array_length(t, 1)];
  end loop;
  l := regexp_replace(coalesce(array_to_string(t, ''), ''), '[^a-z]', '', 'g');
end $$;

create or replace function cliente_json(c clientes) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('usuario', c.usuario, 'nombre', c.nombre, 'apellido', c.apellido, 'celular', c.celular, 'correo', c.correo,
    'citas', coalesce((select jsonb_agg(jsonb_build_object('codigo', x.codigo, 'inicio', x.inicio, 'fin', x.fin, 'servicio', x.servicio,
                                                          'duracion', x.duracion, 'estado', x.estado, 'nota', x.nota) order by x.inicio)
                         from citas x where x.cliente_id = c.id and x.estado <> 'cancelada' and x.fin > now()), '[]'::jsonb))
$$;

create or replace function cliente_registrar(
  p_perfil text, p_nombre text, p_apellido text, p_celular text, p_correo text, p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_nom text; v_ape text; v_n text; v_l text; v_cel text; v_mail text; v_clave text; v_hash text;
  c clientes; k int; cand text;
begin
  if not exists (select 1 from perfiles_duenos d where d.perfil = p_perfil) then
    return jsonb_build_object('ok', false, 'error', 'perfil');
  end if;
  if p_token is null or char_length(p_token) < 16 then
    return jsonb_build_object('ok', false, 'error', 'token');
  end if;
  v_nom  := btrim(regexp_replace(coalesce(p_nombre, ''),   '\s+', ' ', 'g'));
  v_ape  := btrim(regexp_replace(coalesce(p_apellido, ''), '\s+', ' ', 'g'));
  v_cel  := norm_cel(p_celular);
  v_mail := lower(btrim(coalesce(p_correo, '')));
  select u.n, u.l into v_n, v_l from usuario_partes(v_nom, v_ape) u;
  if char_length(v_n) < 2 or char_length(v_l) < 2 or char_length(v_nom) > 50 or char_length(v_ape) > 50
     or v_cel !~ '^[0-9]{8,15}$' or v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_mail) > 160 then
    return jsonb_build_object('ok', false, 'error', 'datos');
  end if;
  v_hash  := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  v_clave := lower(sin_acentos(v_nom)) || '|' || lower(sin_acentos(v_ape)) || '|' || v_cel || '|' || v_mail;

  -- la misma persona (los 4 datos iguales): vuelve a su usuario
  select * into c from clientes where perfil = p_perfil and clave = v_clave for update;
  if found then
    if c.bloqueado_hasta is not null and c.bloqueado_hasta > now() then
      return jsonb_build_object('ok', false, 'error', 'bloqueado');
    end if;
    update clientes set token_hash = v_hash, fallos = 0, bloqueado_hasta = null where id = c.id;
    update citas set token_hash = v_hash where cliente_id = c.id;
    return cliente_json(c) || jsonb_build_object('ok', true, 'nuevo', false);
  end if;

  if (select count(*) from clientes x where x.perfil = p_perfil and x.celular = v_cel) >= 5 then
    return jsonb_build_object('ok', false, 'error', 'limite');
  end if;

  -- usuario: nombre + 2 letras del apellido; si ya existe, una letra más (la siguiente); al agotarse el apellido, un número
  k := least(2, char_length(v_l));
  loop
    cand := case when k <= char_length(v_l) then v_n || left(v_l, k)
                 else v_n || v_l || (k - char_length(v_l) + 1)::text end;
    begin
      insert into clientes (perfil, usuario, nombre, apellido, celular, correo, clave, token_hash)
      values (p_perfil, cand, v_nom, v_ape, v_cel, v_mail, v_clave, v_hash)
      returning * into c;
      exit;
    exception when unique_violation then
      k := k + 1;
      if k > char_length(v_l) + 200 then return jsonb_build_object('ok', false, 'error', 'datos'); end if;
    end;
  end loop;
  return cliente_json(c) || jsonb_build_object('ok', true, 'nuevo', true);
end $$;

-- volver a entrar (otro teléfono, otro navegador): usuario + celular. 5 fallos = 15 min de espera.
create or replace function cliente_entrar(p_perfil text, p_usuario text, p_celular text, p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c clientes; v_hash text;
begin
  if p_token is null or char_length(p_token) < 16 then
    return jsonb_build_object('ok', false, 'error', 'token');
  end if;
  select * into c from clientes where perfil = p_perfil and usuario = lower(btrim(coalesce(p_usuario, ''))) for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'credenciales'); end if;
  if c.bloqueado_hasta is not null and c.bloqueado_hasta > now() then
    return jsonb_build_object('ok', false, 'error', 'bloqueado');
  end if;
  if c.celular <> norm_cel(p_celular) then
    update clientes
       set fallos = case when fallos + 1 >= 5 then 0 else fallos + 1 end,
           bloqueado_hasta = case when fallos + 1 >= 5 then now() + interval '15 minutes' else bloqueado_hasta end
     where id = c.id;
    return jsonb_build_object('ok', false, 'error', 'credenciales');
  end if;
  v_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  update clientes set token_hash = v_hash, fallos = 0, bloqueado_hasta = null where id = c.id;
  update citas set token_hash = v_hash where cliente_id = c.id;
  return cliente_json(c) || jsonb_build_object('ok', true, 'nuevo', false);
end $$;

-- ---------- agenda ----------
drop function if exists agenda_reservar(text, text, timestamptz, int, text, text, text, text, text, text);
create or replace function agenda_reservar(
  p_perfil text, p_codigo text, p_inicio timestamptz, p_duracion int, p_servicio text,
  p_usuario text, p_token text, p_nota text)
returns json language plpgsql security definer set search_path = public as $$
declare v_fin timestamptz; v_n int; cli clientes;
begin
  if not exists (select 1 from perfiles_duenos d where d.perfil = p_perfil) then
    return json_build_object('ok', false, 'error', 'perfil');
  end if;
  select * into cli from clientes
   where perfil = p_perfil and usuario = lower(btrim(coalesce(p_usuario, '')))
     and token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if not found then return json_build_object('ok', false, 'error', 'cliente'); end if;
  if p_inicio < now() then return json_build_object('ok', false, 'error', 'pasado'); end if;
  if p_inicio > now() + interval '180 days' then return json_build_object('ok', false, 'error', 'lejano'); end if;
  if p_duracion is null or p_duracion not between 5 and 480 then
    return json_build_object('ok', false, 'error', 'datos');
  end if;
  v_fin := p_inicio + make_interval(mins => p_duracion);

  select count(*) into v_n from citas c
   where c.perfil = p_perfil and c.estado <> 'cancelada' and c.fin > now() and norm_cel(c.telefono) = cli.celular;
  if v_n >= 3 then return json_build_object('ok', false, 'error', 'limite'); end if;

  if exists (select 1 from bloqueos b where b.perfil = p_perfil and tstzrange(b.inicio, b.fin) && tstzrange(p_inicio, v_fin)) then
    return json_build_object('ok', false, 'error', 'ocupado');
  end if;

  insert into citas (perfil, codigo, inicio, fin, servicio, duracion, nombre, telefono, correo, nota, usuario, cliente_id, token_hash)
  values (p_perfil, upper(p_codigo), p_inicio, v_fin, p_servicio, p_duracion, cli.nombre || ' ' || cli.apellido, cli.celular, cli.correo,
          nullif(trim(coalesce(p_nota, '')), ''), cli.usuario, cli.id, cli.token_hash);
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
revoke all on function agenda_reservar(text, text, timestamptz, int, text, text, text, text) from public;
revoke all on function cliente_registrar(text, text, text, text, text, text) from public;
revoke all on function cliente_entrar(text, text, text, text) from public;
revoke all on function cliente_json(clientes) from public, anon, authenticated;
revoke all on function agenda_mia(text, text) from public;
revoke all on function agenda_mover(text, text, timestamptz) from public;
revoke all on function agenda_cancelar(text, text) from public;
grant execute on function agenda_ocupadas(text, timestamptz, timestamptz) to anon, authenticated;
grant execute on function agenda_reservar(text, text, timestamptz, int, text, text, text, text) to anon, authenticated;
grant execute on function cliente_registrar(text, text, text, text, text, text) to anon, authenticated;
grant execute on function cliente_entrar(text, text, text, text) to anon, authenticated;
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
