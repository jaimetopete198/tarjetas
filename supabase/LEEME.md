# Base de datos gratis (Supabase) para la agenda del consultorio

Esta guía deja la agenda **compartida y guardada en la nube**: los pacientes se registran (con su permiso), piden cita, y el consultorio ve todo en su panel. Los **avisos por correo y WhatsApp** quedan preparados, pero apagados hasta que tengas dominio.

**Qué haces tú y qué hago yo**

| Tú | Yo |
|---|---|
| Crear la cuenta y el proyecto en Supabase (nadie más puede hacerlo por ti) | Dejar los archivos listos y probados (ya están en esta carpeta) |
| Pegar 2 archivos SQL y crear el usuario del doctor | Poner la URL y la llave pública en la web y subirla (cuando digas «Sí, sube») |
| Comprar el dominio y abrir las cuentas de Resend y Meta (más adelante) | Encender los avisos en la web cuando todo esté probado |

Reglas que no cambian: **nunca me mandes contraseñas ni la llave `secret` / `service_role`**. Lo único que necesito de Supabase es la *Project URL* y la llave *publishable* (o *anon*), que son públicas a propósito.

---

## Parte 1 · Lo gratis y ya (unos 20 minutos)

### Paso 1 · Crear la cuenta y un proyecto NUEVO
1. Entra a https://supabase.com y crea tu cuenta.
2. **New project**. Ponle un nombre (por ejemplo `consultorio-martinalexei`), inventa una contraseña de la base y **guárdala** en tu gestor de contraseñas. Elige una región cercana (para Guadalajara sirve una del oeste de EE. UU.) y el plan **Free**.
3. Usa un proyecto **nuevo y vacío**, no el de los hielos. Las tablas `clientes` y `citas` chocarían con las de allá y el plan gratis permite pocos proyectos. Por seguridad, `setup.sql` se detiene con un aviso claro si encuentra tablas ajenas con esos nombres.
4. Si el panel muestra un interruptor **Enable Data API**, déjalo **encendido** (la agenda lo usa). Si ofrece «exponer tablas nuevas automáticamente», da igual: `setup.sql` da los permisos él solo, tabla por tabla.

### Paso 2 · Pegar `setup.sql`
1. Copia **todo** el archivo `supabase/setup.sql`. Para que no se dañen los acentos, hazlo desde Terminal:
   ```bash
   cd ~/Documents/tarjetas && LANG=en_US.UTF-8 pbcopy < supabase/setup.sql
   ```
2. En Supabase: **SQL Editor > New query**, pega (⌘V) y **Run**.
3. Puede avisar «destructive operations» por los `drop policy / function / trigger` del archivo. Solo reemplazan piezas del propio archivo: confirma.
4. Debe terminar con **Success**. Se puede correr otra vez sin romper nada ni borrar datos.

### Paso 3 · El usuario del doctor
1. **Authentication > Users > Add user > Create new user**: correo y contraseña con los que el doctor entrará a su panel. Marca **Auto Confirm User**.
2. **SQL Editor**: cambia el correo y corre esto:
   ```sql
   insert into perfiles_duenos (user_id, perfil)
   select id, 'martinalexei' from auth.users where email = 'CORREO-DEL-DOCTOR'
   on conflict do nothing;
   ```
3. **Authentication > Sign In / Providers**: apaga **Allow new users to sign up**. Así nadie más puede crearse una cuenta de administrador.

### Paso 4 · Mandarme los dos datos públicos
Abre **Project Settings > API Keys** (ahí salen la llave *publishable* y la *secret*: copia solo la publishable). La **Project URL** también aparece en el botón **Connect** de arriba y en **Project Settings > Data API**. Copia:
- **Project URL**: `https://xxxxxxxx.supabase.co`
- La llave **publishable** (`sb_publishable_…`) o, en proyectos viejos, la **anon**.

Pégamelas en el chat. Yo las pongo en `js/profiles.js` (`cloud: { url, key }`) y, cuando digas «Sí, sube», las publico. **No me mandes la llave `secret` ni la `service_role`.**

### Paso 5 · Que el plan gratis no se pause (`latido.sql`)
Supabase pausa los proyectos gratis que casi no se usan: según su documentación, unas pocas consultas al día durante la semana bastan para evitarlo. `latido.sql` programa en la propia base una llamada **3 veces al día**, igual que lo haría un visitante.
1. Abre `supabase/latido.sql` y cambia los dos textos marcados con `<<< CAMBIA`: la Project URL y la llave **publishable**. El archivo se niega a correr si dejas los textos de ejemplo o si pones una llave secreta.
2. Cópialo (como en el paso 2), pégalo en **SQL Editor** y **Run**.
3. Si te dice que no puede activar `pg_cron` o `pg_net`: **Database > Extensions**, enciéndelas y córrelo otra vez.
4. Para comprobarlo, un día después:
   ```sql
   select jobname, status, start_time from cron.job_run_details order by start_time desc limit 10;
   select n, ultimo from latido;
   ```
   Si el proyecto llegara a pausarse, se reactiva con un clic desde el panel (Supabase avisa por correo antes). Como respaldo puedes crear una tarea gratis en cron-job.org que haga `POST {Project URL}/rest/v1/rpc/ping` con el encabezado `apikey: {llave publishable}` y cuerpo `{}`.

### Paso 6 · Probar (lo hacemos juntos)
Cuando la web ya traiga la URL y la llave: abre la tarjeta, crea un usuario de prueba, pide una cita, entra a `…/#/martinalexei/panel` con el correo del doctor, confírmala y revisa que el paciente vea «Confirmada». Después, en **Table Editor**, borra lo de prueba (receta abajo).

---

## Parte 2 · Avisos por correo (cuando tengas dominio)

**Por qué espera:** Resend solo manda a pacientes desde un dominio verificado tuyo, y la web no debe prometer avisos que todavía no existen. Mientras `avisos` esté vacío en `js/profiles.js`, la casilla de avisos **no aparece** y la cola no manda nada.

**Qué hay ya hecho:**
- Cada cita nueva, confirmada, movida o cancelada deja filas en la tabla `avisos` (solo si el paciente marcó el permiso), más un **recordatorio 24 h antes**.
- La función `enviar-avisos` (`supabase/functions/enviar-avisos/index.ts`) las manda. La llama la base cada 5 minutos, **solo si hay algo pendiente** (`avisos.sql`).
- Si un envío falla por algo pasajero, se vuelve a intentar más tarde (3 intentos en total). Un aviso no se manda dos veces, y si ya pasó la cita o el paciente quitó su permiso, se omite.

### Paso 7 · Dominio y Resend
1. **Compra el dominio tú** (por ejemplo en Cloudflare o Namecheap). Para ligar la tarjeta a ese dominio hay un paso aparte en GitHub Pages: dímelo y lo preparo.
2. Cuenta gratis en https://resend.com. Su plan gratis permite 100 correos al día (3,000 al mes) según lo que publica Resend en diciembre 2026: revísalo antes de depender de ello.
3. **Domains > Add domain**: copia los registros DNS que te da (SPF y DKIM) en el panel de tu dominio y espera a que diga **Verified**.
4. **API Keys > Create API key** con permiso solo de envío. Guárdala: se pone en Supabase, **no** en el chat ni en la web.

### Paso 8 · Subir la función
Elige una de las dos formas.

**A) Desde el panel:** **Edge Functions > Deploy a new function > Via Editor**. Nombre exacto: `enviar-avisos`. Pega el contenido de `supabase/functions/enviar-avisos/index.ts` y **Deploy**. Después, en los detalles de esa función, apaga la verificación de JWT («Verify JWT» o «Enforce JWT verification», el nombre puede variar). Hace falta porque la base la llama con un secreto propio y no con un login: sin eso Supabase la rechaza con un 401 antes de que corra. Si no encuentras el interruptor, usa la forma B, que lo apaga con `--no-verify-jwt`.

**B) Con la herramienta de línea de comandos** (necesita Node):
```bash
cd ~/Documents/tarjetas && npx supabase login
```
```bash
npx supabase link --project-ref TU-PROJECT-REF
```
```bash
npx supabase functions deploy enviar-avisos --no-verify-jwt
```
(`TU-PROJECT-REF` son las letras de tu Project URL, antes de `.supabase.co`.)

### Paso 9 · Los secretos de la función
**Edge Functions > Secrets** (o `npx supabase secrets set NOMBRE=valor`). Estos son los nombres exactos:

| Secreto | Para qué | Ejemplo |
|---|---|---|
| `CRON_SECRET` | La «contraseña» entre la base y la función. 32 o más letras y números al azar | (inventa uno y úsalo también en el paso 10) |
| `RESEND_API_KEY` | La llave de Resend | `re_…` |
| `MAIL_FROM` | Quién aparece como remitente (dominio verificado) | `Dr. Martin Alexei <citas@tudominio.com>` |
| `CONSULTORIO_NOMBRE` | Nombre en el correo | `Dr. Martin Alexei` |
| `CONSULTORIO_DIRECCION` | Dónde es la cita (opcional) | `Av. Ejemplo 123, Guadalajara` |
| `CONSULTORIO_CORREO` | A dónde le responde el paciente (opcional) | `contacto@tudominio.com` |
| `SITIO_URL` | Enlace de la tarjeta (opcional) | `https://tudominio.com/` |
| `CONSULTORIO_TZ` | Zona horaria (opcional, por defecto Guadalajara) | `America/Mexico_City` |

Supabase ya le pone solo la URL del proyecto y su llave interna: no las agregues. (Los nombres que empiezan con `SUPABASE_` ni siquiera se pueden crear.)

### Paso 10 · Programar el envío (`avisos.sql`)
1. Abre `supabase/avisos.sql` y cambia los dos textos `<<< CAMBIA`: la Project URL y el **mismo** `CRON_SECRET` del paso anterior (se guarda en la bóveda de Supabase, no en el texto de la tarea).
2. Cópialo, pégalo en **SQL Editor** y **Run**.
3. Para ver qué pasó:
   ```sql
   select canal, tipo, estado, detalle, enviar_en from avisos order by id desc limit 20;
   select jobname, status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;
   ```
   Estados: `pendiente`, `enviando`, `enviado`, `omitido` (por ejemplo «correo sin configurar») y `error` (el `detalle` dice el motivo, por ejemplo «Resend 403…» si el dominio no está verificado).

### Paso 11 · Encender en la web
Dime «enciende correo» y pongo `avisos: ["correo"]` en `js/profiles.js`: aparece la casilla «Avisarme de mi cita por correo» y la sección en el aviso de privacidad. Antes haz una cita de prueba con tu propio correo y comprueba que llegan la solicitud y la confirmación.

---

## Parte 3 · WhatsApp (opcional, de paga por mensaje)

**Lo gratis ya existe:** en el panel, cada cita tiene un botón de WhatsApp que abre el chat con el mensaje armado, y el doctor lo manda con un toque.

**Automático** (API de WhatsApp Business de Meta) es de pago por mensaje y más trabajoso. Revisa la tarifa vigente para México en la página de Meta antes de decidir. Se necesita:
1. Una cuenta de Meta Business, una app con el producto **WhatsApp** y un número del consultorio que no esté ya registrado en WhatsApp.
2. Un **token permanente** (de un usuario del sistema) y el **Phone number ID**. Se guardan como secretos `WA_TOKEN` y `WA_PHONE_ID`.
3. Cinco **plantillas** aprobadas por Meta, categoría *Utilidad*, idioma *Español (México)*. WhatsApp solo permite iniciar conversación con plantillas. La función manda tres variables, siempre en este orden: **{{1}} nombre, {{2}} fecha y hora, {{3}} servicio**.

| Nombre de la plantilla | Texto |
|---|---|
| `cita_solicitud` | Hola {{1}}, recibimos tu solicitud de cita para el {{2}} ({{3}}). Te la confirmaremos pronto. |
| `cita_confirmada` | Hola {{1}}, tu cita del {{2}} ({{3}}) está confirmada. ¡Te esperamos! |
| `cita_cambio` | Hola {{1}}, actualizamos tu cita: ahora es el {{2}} ({{3}}) y queda pendiente de confirmar. |
| `cita_cancelada` | Hola {{1}}, tu cita del {{2}} ({{3}}) fue cancelada. Si quieres agendar otra, escríbenos. |
| `cita_recordatorio` | Hola {{1}}, te recordamos tu cita de mañana, el {{2}} ({{3}}). ¡Te esperamos! |

Meta pide ejemplos de cada variable al enviar la plantilla (por ejemplo: `Ana`, `viernes 18 de diciembre, 12:00`, `Limpieza dental`). Si usas otros nombres de plantilla, agrega un secreto por cada uno: `WA_PLANTILLA_SOLICITUD`, `WA_PLANTILLA_CONFIRMADA`, `WA_PLANTILLA_CAMBIO`, `WA_PLANTILLA_CANCELADA`, `WA_PLANTILLA_RECORDATORIO`. Otros secretos opcionales: `WA_LANG` (por defecto `es_MX`) y `WA_GRAPH_VERSION`.

Cuando estén aprobadas, dime «enciende WhatsApp» y pongo `avisos: ["correo", "whatsapp"]`. Los celulares mexicanos se mandan como `52` + 10 dígitos.

---

## Privacidad: lo que debes saber

- Un servicio dental o una nota pueden revelar información de salud, que la ley mexicana trata como **dato sensible**. Por eso el registro pide una casilla **obligatoria** («Acepto el aviso de privacidad») y la base **no guarda nada** si no se marca. Los avisos por correo y WhatsApp son opcionales y **vienen sin marcar**.
- La base guarda cuándo y qué versión del aviso aceptó cada paciente. Si cambias el texto de `privacidad.html`, sube `avisoVersion` en `js/profiles.js`.
- **El texto de `privacidad.html` es un BORRADOR.** Que lo revise un abogado antes de enseñárselo a pacientes. Además, el domicilio, correo y teléfono del consultorio que salen ahí son de muestra: pon los reales en `js/profiles.js`.
- Esos datos del consultorio son públicos (la página y el repositorio de GitHub lo son). Los de los pacientes **no**: solo los lee el dueño del perfil con su login.
- Proveedores que ven datos y que el aviso nombra solo si están encendidos: GitHub Pages (la página), Supabase (base de datos), Resend (correo) y Meta (WhatsApp).
- Respaldos: revisa en la página de precios de Supabase si el plan gratis incluye copias de seguridad. Si no, descarga de vez en cuando las tablas desde **Table Editor** (exportar a CSV).

### Atender a un paciente que pide borrar sus datos
Cada cita guarda su propia copia del nombre, teléfono, correo y nota, así que **borrar solo al usuario no basta**. Esta receta borra al paciente, sus citas y sus avisos (cambia el perfil y el usuario). Está probada.
```sql
do $$
declare v_perfil text := 'martinalexei'; v_usuario text := 'anape'; v_id uuid; n int;
begin
  select id into v_id from clientes where perfil = v_perfil and usuario = v_usuario;
  if v_id is null then raise exception 'No encontré ese usuario en ese perfil.'; end if;
  delete from citas where cliente_id = v_id;
  get diagnostics n = row_count;
  delete from clientes where id = v_id;
  raise notice 'Borrado: % cita(s) y su usuario.', n;
end $$;
```
Para ver si quedó una cita hecha sin usuario con el mismo teléfono o correo, revísala a mano antes de borrarla:
```sql
select id, codigo, inicio, nombre, telefono, correo from citas where telefono like '%3300000001%' or correo ilike 'ana@%';
```

---

## Si algo falla

| Síntoma | Qué pasa y qué hacer |
|---|---|
| «Este proyecto ya tiene una tabla … que no es de la agenda» | Estás en un proyecto que ya se usa para otra cosa. Crea uno nuevo y vacío. |
| `permission denied for table …` (código 42501) | Faltó dar permisos: corre `setup.sql` completo otra vez. Supabase ya no abre las tablas nuevas a la web por defecto, y el archivo da cada permiso a propósito. |
| Los acentos salen como `Ã©` | Copiaste mal. Usa el comando `LANG=en_US.UTF-8 pbcopy < …` del paso 2. |
| Al correr `latido.sql` o `avisos.sql` falla `pg_cron`, `pg_net` o Vault | **Database > Extensions**, enciende `pg_cron`, `pg_net` y `supabase_vault` y córrelo otra vez. Si sigue, cópiame el mensaje de error completo. |
| Los avisos quedan en `omitido` con «correo sin configurar» | Faltan `RESEND_API_KEY` o `MAIL_FROM` en los secretos. |
| Quedan en `error` con «Resend 403» o «422» | Dominio sin verificar, remitente que no coincide con el dominio o correo del paciente inválido. |
| La función contesta 401 | El `CRON_SECRET` del secreto y el de `avisos.sql` no son el mismo. Corrige y vuelve a correr `avisos.sql`. |
| La función contesta 500 «falta CRON_SECRET» | No existe el secreto o mide menos de 16 caracteres. |
| El panel no muestra citas | Falta el paso 3.2 (`perfiles_duenos`) o el perfil no se llama igual que en `js/profiles.js`. |

---

## Qué está probado y qué no

**Probado (en esta Mac, con Postgres 16 local):**
- `setup.sql`: 64 pruebas, bajo los dos regímenes de permisos de Supabase (el anterior y el nuevo, sin permisos automáticos). Se corrió 3 veces seguidas sin errores y conservando datos. Cubre consentimiento obligatorio, cola de avisos, permisos del doctor y del público, concurrencia (8 registros a la vez) y que una falla en los avisos nunca impide agendar.
- La función `enviar-avisos`: 25 pruebas con Resend, Meta y base simulados, y una corrida completa contra la cola real de Postgres (no repite envíos).
- `latido.sql` y `avisos.sql`: con `pg_cron`, `pg_net` y la bóveda **simulados** (se niegan con los textos de ejemplo o con una llave secreta, se pueden correr dos veces, y el comando programado llama a la función solo si hay algo pendiente).
- La web: registro con casillas, «Mi usuario» con sus preferencias, panel del doctor, en laptop y teléfono.

**No probado, porque requiere cuentas reales tuyas:** el proyecto de Supabase real, `pg_cron` / `pg_net` / la bóveda ahí, el despliegue de la función, Resend y WhatsApp de Meta (incluida la aprobación de plantillas). Si algo de eso falla, mándame el mensaje exacto y lo corrijo.

Fuentes de la documentación oficial consultada (diciembre 2026): https://supabase.com/changelog (tablas nuevas sin acceso por defecto, #45329), https://supabase.com/docs/guides/platform/free-project-pausing, https://supabase.com/docs/guides/functions/schedule-functions, https://supabase.com/docs/guides/functions/secrets y https://resend.com/docs.
