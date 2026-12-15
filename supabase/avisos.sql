-- ============================================================
-- ENVÍO DE AVISOS · tareas programadas
--
-- Córrelo SOLO cuando ya esté listo el correo (y, si quieres, WhatsApp). Antes:
--   1) setup.sql corrido.
--   2) La función "enviar-avisos" desplegada (Edge Functions), con "Verify JWT" apagado.
--   3) Sus secretos puestos (Edge Functions > Secrets): CRON_SECRET, RESEND_API_KEY, MAIL_FROM…
--      Todo está explicado en supabase/LEEME.md, parte 2.
--
-- Qué hace: cada 5 minutos la base revisa la cola "avisos". Si hay algo por mandar,
-- llama a la función; si no, no hace nada. Además borra los avisos de hace más de 90 días.
--
-- Antes de correrlo, cambia los DOS textos marcados con  <<< CAMBIA.
-- Se puede correr otra vez sin romper nada. Para apagarlo:
--   select cron.unschedule('enviar-avisos');  select cron.unschedule('limpiar-avisos');
-- ============================================================

do $$
begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  create extension if not exists supabase_vault with schema vault;
exception when others then
  raise exception 'No pude activar pg_cron, pg_net o Vault desde aquí (%). Enciéndelas en Database > Extensions y corre esto otra vez.', sqlerrm;
end $$;

do $$
declare
  v_url text := 'https://TU-PROYECTO.supabase.co';  -- <<< CAMBIA: la Project URL (Project Settings > API)
  v_sec text := 'PON-AQUI-UN-SECRETO-LARGO';        -- <<< CAMBIA: 32 o más letras y números al azar. EL MISMO que pones como CRON_SECRET en Edge Functions > Secrets
  v_id  uuid;
begin
  if v_url like '%TU-PROYECTO%' or v_sec like 'PON-AQUI%' then
    raise exception 'Cambia TU-PROYECTO y PON-AQUI-UN-SECRETO-LARGO por tus datos.';
  end if;
  if char_length(v_sec) < 32 then
    raise exception 'El secreto es muy corto: usa 32 o más caracteres.';
  end if;

  -- se guardan en la bóveda (Vault) de Supabase, no en el texto de la tarea
  select id into v_id from vault.secrets where name = 'avisos_url';
  if v_id is null then perform vault.create_secret(rtrim(v_url, '/'), 'avisos_url'); else perform vault.update_secret(v_id, rtrim(v_url, '/')); end if;
  select id into v_id from vault.secrets where name = 'avisos_secreto';
  if v_id is null then perform vault.create_secret(v_sec, 'avisos_secreto'); else perform vault.update_secret(v_id, v_sec); end if;
end $$;

select cron.schedule('enviar-avisos', '*/5 * * * *', $job$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'avisos_url') || '/functions/v1/enviar-avisos',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'avisos_secreto')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 20000)
  where exists (select 1 from public.avisos where estado = 'pendiente' and enviar_en <= now());
$job$);

select cron.schedule('limpiar-avisos', '30 4 * * *', $job$ delete from public.avisos where creado < now() - interval '90 days' $job$);

-- Para ver qué ha pasado:
--   select canal, tipo, estado, detalle, enviar_en from public.avisos order by id desc limit 20;
--   select jobname, status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;
