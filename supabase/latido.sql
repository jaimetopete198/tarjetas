-- ============================================================
-- LATIDO · que el plan gratis de Supabase NO pause el proyecto
--
-- El plan gratis pausa los proyectos que casi no se usan (según Supabase, unas
-- cuantas consultas al día durante la semana bastan para que no pase). Con este
-- archivo, la base se llama sola 3 veces al día, igual que lo haría un visitante.
--
-- Cuándo: después de setup.sql. Pégalo en SQL Editor > New query y dale Run.
-- Antes de correrlo, cambia los DOS textos marcados con  <<< CAMBIA.
-- Se puede correr otra vez sin romper nada (reemplaza las tareas).
--
-- Si Supabase dice que no puede activar pg_cron o pg_net: Database > Extensions,
-- busca "pg_cron" y "pg_net", enciéndelas y corre esto otra vez.
-- Para apagarlo:  select cron.unschedule('latido-api');  select cron.unschedule('latido-db');
-- ============================================================

do $$
begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
exception when others then
  raise exception 'No pude activar pg_cron/pg_net desde aquí (%). Enciéndelas en Database > Extensions y corre esto otra vez.', sqlerrm;
end $$;

do $$
declare
  v_url text := 'https://TU-PROYECTO.supabase.co';  -- <<< CAMBIA: la Project URL (Project Settings > API)
  v_key text := 'TU-LLAVE-PUBLICA';                  -- <<< CAMBIA: la llave publishable (sb_publishable_...) o anon. NUNCA la secret ni la service_role
begin
  if v_url like '%TU-PROYECTO%' or v_key like 'TU-LLAVE%' then
    raise exception 'Cambia TU-PROYECTO y TU-LLAVE-PUBLICA por los datos de tu proyecto (Project Settings > API).';
  end if;
  if v_key ilike 'sb_secret%' or v_key ilike '%service_role%' then
    raise exception 'Esa es una llave SECRETA. Aquí va solo la publishable (o anon).';
  end if;

  -- 1) por la API, como un visitante: es la actividad que Supabase cuenta con más seguridad
  perform cron.schedule('latido-api', '17 */8 * * *',
    format($j$ select net.http_post(url := %L, headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', %L), body := '{}'::jsonb) $j$,
           rtrim(v_url, '/') || '/rest/v1/rpc/ping', v_key));
  -- 2) y por dentro de la base
  perform cron.schedule('latido-db', '47 */8 * * *', 'select public.ping()');
end $$;

-- Para comprobar que quedó: select jobname, schedule, active from cron.job;
-- Y que corre:              select jobname, status, start_time from cron.job_run_details order by start_time desc limit 10;
