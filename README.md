# Tarjeta digital

Una tarjeta física (con QR o NFC) abre esta web con tres pestañas flotantes abajo: **Perfil** (presentación y currículum útil), **Nueva Cita** (en 4 pasos) y **Contacto** (todos los datos de contacto). Fondo blanco, contenedores suaves.

## Probar
```
cd ~/Documents/tarjetas
python3 -m http.server 8771
```
Abre http://localhost:8771. Esta página es del **Dr. Martin Alexei** (`only: "martinalexei"` en `window.TARJETAS`): cualquier dirección abre su perfil. Los perfiles `abogada` y `disenador` quedan en `js/profiles.js` solo como plantillas; para usarlos, quita `only`.

## Archivos
| Archivo | Qué es |
|---|---|
| `index.html` | La tarjeta digital (pestañas Perfil, Nueva Cita y Contacto) |
| `tarjeta.html` | Tarjeta física de 9 × 5 cm (frente y reverso con el QR) para imprimir o guardar en PDF |
| `js/profiles.js` | **Los datos de cada cliente** y los ajustes del sitio (`window.TARJETAS`) |
| `js/app.js` | Lógica: rutas, currículum, cita en 4 pasos, vCard, calendario |
| `js/tiempo.js` | Horas en la zona del consultorio |
| `js/nube.js` | Conexión con Supabase (agenda compartida y sesión del consultorio) |
| `js/panel.js` | Panel del consultorio (`#/<perfil>/panel`) |
| `supabase/setup.sql` | Base de datos de la agenda: tablas, permisos explícitos, reglas de seguridad, consentimiento y cola de avisos |
| `supabase/LEEME.md` | **Guía paso a paso** (Supabase gratis, latido, correo con Resend, WhatsApp, privacidad, qué hacer si algo falla) |
| `supabase/latido.sql` | Tarea programada que evita que el plan gratis pause el proyecto (3 llamadas al día) |
| `supabase/avisos.sql` | Tarea programada que manda los avisos pendientes (solo se corre cuando hay dominio y correo) |
| `supabase/functions/enviar-avisos/index.ts` | Función de Supabase que manda los avisos por correo (Resend) y WhatsApp (Meta) |
| `privacidad.html` | Aviso de privacidad (**borrador**: que lo revise un abogado). Sus datos salen de `js/profiles.js` |
| `js/qr.js` | Generador de QR propio (sin librerías); comprobado con lector real hasta 209 caracteres |
| `css/styles.css` | Diseño (Inter para el texto y Playfair Display, serif, para rótulos, fechas y pestañas) |
| `assets/logo.svg`, `assets/favicon.svg` | Logo de MARTINALEXEI (encabezado) y favicon; se asignan en el perfil con `logo` y `favicon` |
| `assets/trabajos/` | Fotos verticales (3:4) del carrusel de **Trabajos** del currículum; hoy 5 de muestra |
| `assets/historias/` | Videos de las historias del carrusel del Perfil. Hoy son 8 de banco libre (Mixkit, licencia libre), pendientes de cambiar por los reels propios; ver «Historias» |
| `agenda.html`, `css/agenda.css`, `js/agenda.js` | Vista interna del doctor en `/agenda` (Hoy, Mañana, Semana). Solo diseño, con pacientes de ejemplo: todavía no lee la agenda real |
| `cliente.html`, `css/cliente.css`, `js/cliente.js` | Vista del cliente en `/cliente` (citas pendientes y wallet de tarjetas). Solo diseño, con datos de ejemplo. Usa también `css/agenda.css` |
| `assets/doctor.jpg` | Foto del doctor en el círculo de la presentación (`photo` en el perfil) |

## Agregar un cliente
1. En `js/profiles.js` copia un bloque, cambia la clave y `slug`, y llena los datos.
2. Su tarjeta queda en `…/#/<slug>`; su cita directa en `…/#/<slug>/cita`.
3. Abre `tarjeta.html#/<slug>` para imprimir su tarjeta física.
4. Campos vacíos (por ejemplo `whatsapp`) se ocultan solos.
5. Dirección actual: `https://martinalexei.pages.dev/` (Cloudflare Pages, se publica sola con cada `git push` a `main`). Si cambia a un dominio propio, escribe la nueva en `baseUrl` **antes de imprimir** (el QR queda fijo). Si el sitio es de una sola persona, pon su clave en `only`.

## Qué hace cada parte
- **Encabezado** bajito (67 px en laptop, 56 en teléfono): el logo de MARTINALEXEI **centrado** y chico y, a la derecha, el ícono de usuario (Mi usuario). Al bajar no lleva línea: solo una sombra apenas visible que da un poco de profundidad.
- **Pestañas flotantes**, centradas abajo y sin contenedor: **Perfil**, **Nueva Cita** y **Contacto**, en la letra de los títulos (Inter), chicas y en gris claro; la elegida va en negritas y en negro. En teléfono se esconden mientras escribes en un formulario.
- **Mi usuario** (ícono del encabezado, `#/<perfil>/cuenta`): login rápido para el paciente con nombre, apellido, celular y correo. El usuario se arma solo: **nombre + 2 primeras letras del apellido** (Ana Pérez → `anape`). Si ya existe, se añade la siguiente letra: `anaper`, `anapere`… y si el apellido se acaba, un número. Con el usuario ya no se vuelven a escribir los datos al agendar. Al crearlo hay que marcar «Acepto el aviso de privacidad» (obligatorio). Con la agenda en la nube y los avisos encendidos aparecen, sin marcar, las casillas de avisos por correo y WhatsApp, y dentro de «Mi usuario» se pueden cambiar (ver «Agenda compartida»).
- **Perfil** (`#/<perfil>`): de arriba abajo, tres bloques.
  1. **Presentación**: nombre grande, la frase (`tagline`; cada oración va en su propio renglón), cifras (`stats`: hoy 7+ años, 1000+ tratamientos y 4.9 en Google) y accesos rápidos: llamar, WhatsApp, correo, guardar contacto, compartir.
  2. **Historias**: un carrusel giratorio de pantallas con forma de celular (9:16), como lo que se sube a Instagram, pero **sin marcos ni cajas**: solo la pantalla flotando sobre el blanco, con esquinas redondeadas y una sombra muy suave. En laptop y tableta horizontal se ven **4 de frente y 1 a cada lado**, más lejos, más chica y difuminada; en tableta vertical y teléfono, 2 de frente y 1 a cada lado (en teléfono las de los lados asoman por la orilla). Las de muestra son un degradado claro con una luz que se mueve despacio. Gira sola cada 3.6 s (se detiene al pasar el mouse, al enfocarlo con el teclado, al arrastrar o si el visitante pidió menos movimiento) y también con el dedo o el mouse (arrastrar), con las flechas de abajo, con ← → del teclado o tocando una pantalla de los lados.
  3. **Currículum**: cuatro títulos con el diseño publicado (letra Inter gruesa y grande en gris; el elegido, en negro, corrido a la derecha y con su numerito): **01 Misión y Visión · 02 Trabajos · 03 Formación · 04 Clientes** (en teléfono son pastillas que se deslizan de lado, sin números). El contenido de cada uno va sin cajas, sobre el blanco. Una sección sin datos se oculta sola, y si no hay ninguna desaparece también el bloque y el enlace «Currículum ↓».
     - **Misión y Visión** (`about`): dos párrafos breves. El primero, quién soy y qué me apasiona, en letra serif grande; el segundo, la misión y la visión, más chico («Mi misión» y «Mi visión», o «Misión:» y «Visión:», salen en negritas). Hoy lleva los dos párrafos reales que dio el doctor.
     - **Trabajos** (`works`): un carrusel de fotos verticales 3:4 que flotan sobre el blanco: la de en medio grande y las de los lados más atrás y difuminadas. Abajo, el título del trabajo y una línea con el tipo, el año y el resultado (ej. «Carillas de porcelana · 2026 · 8 piezas en 2 citas»). Cambia solo cada 4.8 s (con las mismas pausas que las historias), con las flechas de los lados, con ← → del teclado, deslizando o tocando una foto de los lados.
     - **Formación** (`studies`): una línea de tiempo. El año va muy grande en gris (como los títulos), debajo el estudio y la escuela, y al pie una línea con un punto por estudio, separados según los años. Se elige tocando un año, deslizando o con ← →; no da la vuelta.
     - **Clientes** (`reviews`): frases de pacientes en letra serif grande, una a la vez, que cambian solas cada 7.5 s (con las mismas pausas). Lo que va entre *asteriscos* sale resaltado y en cursiva. Se cambian con los guiones de abajo, deslizando o con ← →.

  `#/<perfil>/cv` abre directo en el currículum; las direcciones anteriores `#/<perfil>/inicio` también siguen funcionando.

### Historias (`stories` en el perfil)
Cada historia es `{ title, tone }` y se ve como **pantalla de muestra** (degradado claro, sin texto; `title` solo sirve para lectores de pantalla); con `src` se vuelve la foto o el video de verdad:
```js
stories: [
  { title: "Limpieza", tone: 0 },                                         // muestra (tone: 0 a 7, el color)
  { src: "assets/historias/01.jpg", title: "Mi consultorio" },            // foto (.jpg .png .webp)
  { src: "assets/historias/02.mp4", poster: "assets/historias/02.jpg" },  // video (.mp4 .webm .mov), sin sonido y en bucle
]
```
- Pon los archivos en `assets/historias/`. Lo ideal es **vertical 9:16** (por ejemplo 1080 × 1920); si no, se recorta al centro. Un video se reproduce solo mientras su pantalla va de frente y la sección se ve.
- Con menos de 8 historias se repiten para que el giro dé la vuelta completa. Sin `stories` (o vacío) el bloque no aparece.
- Hoy el perfil trae 8 **pantallas de muestra**: cámbialas por las reales antes de entregar. Aún no existe visor a pantalla completa al tocar una historia.
- **Nueva Cita**: servicio → día y hora → tu usuario (crearlo o confirmar que eres tú) → confirmar. Los días van en un **carrusel centrado**: el día elegido siempre queda en medio, con los vecinos a los lados más chicos y más claros (flechas, arrastrar, flechas del teclado o tocar el día de al lado; en teléfono sin flechas). Las horas van todas juntas, en orden, centradas y en filas parejas (siete caben en una; en teléfono, cuatro y tres). Al pie del primer paso hay un aviso discreto «Urgencia dental: contáctanos» (lleva a WhatsApp si está puesto; si no, a llamar; y sin datos, a la pestaña Contacto). Se agrega al calendario (Google o .ics), se puede reprogramar o cancelar, y con la agenda compartida muestra si el consultorio ya la confirmó.
- **Panel** (`#/<perfil>/panel`, con cuenta): citas próximas, confirmar, cancelar, bloquear horarios e historial.
- **Contacto** (`#/<perfil>/contacto`), con el título «¡Contáctanos!» (29 % más chico que antes): tarjeta que gira con QR, teléfono/correo/web/dirección (tocar = acción, ícono = copiar), redes y datos de la empresa. "Guardar en mis contactos" descarga un .vcf. Al pie, un enlace discreto al **Aviso de privacidad** (`privacidad.html`).

### Currículum en el perfil (`js/profiles.js`)
```js
about: ["Primer párrafo: quién soy y qué me apasiona.", "Mi misión es … Mi visión es …"],   // Misión y Visión (2 párrafos)
works: [{ img: "assets/trabajos/01-sonrisa.jpg", title: "Diseño de sonrisa completo",
          type: "Carillas de porcelana", year: "2026", result: "8 piezas en 2 citas" }, …],  // Trabajos
studies: [{ year: "2014", title: "Especialidad en Rehabilitación Oral", school: "Universidad de Guadalajara" }, …], // Formación
reviews: [{ q: "Llegué con miedo y salí con una sonrisa nueva. *El trato del doctor* hace la diferencia.",
            name: "Mariana R.", tag: "Diseño de sonrisa" }, …]                                   // Clientes
```
- **Misión y Visión ya son los textos reales del doctor.** Lo demás de hoy es de MUESTRA (fotos de Trabajos, Formación, frases de Clientes e historias): cámbialo por lo real antes de compartir el enlace con pacientes (las frases de pacientes reales, con su permiso).
- Fotos de Trabajos: verticales 3:4 (unos 720 × 960 px), sin texto ni marcas de agua, en `assets/trabajos/`. Con menos de 5 trabajos se repiten para que el giro dé la vuelta completa. Un trabajo sin `img` no entra al carrusel; si ninguno trae foto se muestra la lista de siempre.
- `studies` puede llevar `kind` (por ejemplo `"Posgrado"`): sale como etiqueta chica arriba del año. Se ordenan solos por año.
- Sin `about` el primer título se llama «Qué hago» y muestra `does` y `skills`; sin `reviews` el último se llama «Empresas» y muestra la lista `clients` (así se ven los perfiles de ejemplo).
- Las fotos de muestra de hoy salen de la plantilla dental del propio proyecto (carpeta `plantilla-dentista`) y se recortaron a 3:4; **confirma su licencia** antes de publicar el sitio con ellas.

## Servicios y horario
Todo vive en el perfil (`js/profiles.js`):
- `services`: la lista, en el orden en que se muestra (`id`, `name`, `desc`, `duration` en minutos, `price`, `icon`). En el primer paso de Nueva Cita cada servicio se ve con su nombre, su descripción corta (`desc`; si falta, se muestra la duración) y el precio (en teléfono, el precio va debajo del texto). Íconos disponibles: `sparkle`, `sun`, `tooth`, `cross`, `check`, `alert`, `file`, `building`, `globe`, `play`.
- Servicios actuales: Limpieza dental y valoración clínica · Blanqueamiento dental profesional · Colocación de implantes dentales · Cirugía oral y extracciones dentales.
- `schedule`: por día de la semana (1 = lunes … 6 = sábado, 0 = domingo), uno o varios bloques `[abre, cierra]`. Con pausa para comer: `1: [[9, 14], [16, 18]]`; con un solo bloque: `6: [9, 14]`. Un día que no aparece es de descanso.
- `slot`: cada cuántos minutos arranca una hora (60 = un cliente por hora); `lead`: horas mínimas de anticipación; `ahead`: cuántos días hacia adelante se puede agendar (28 si no se pone).
- Las horas de todos los bloques salen juntas y en orden, sin separar mañana y tarde.
- Horario actual del Dr. Martin Alexei: lunes a viernes de 9:00 a 14:00 y de 16:00 a 18:00 (arrancan 9, 10, 11, 12, 13 y 16, 17), sábado de 9:00 a 14:00. El texto de la pestaña Contacto sale de `hours` y de la fila «Horario» de `business`: cámbialos junto con `schedule`.

## Agenda compartida (Supabase)
Con esto dos personas ya no pueden pedir la misma hora, el consultorio ve todas las citas en su panel y puede confirmarlas, cancelarlas o bloquear horarios, y los pacientes quedan guardados (con su permiso).
Si no lo conectas (o si falla el internet), la web sigue funcionando: la cita se guarda en el teléfono de quien la pide y se envía por WhatsApp o correo.

**La guía completa, con cada clic, está en [`supabase/LEEME.md`](supabase/LEEME.md).** Resumen de lo gratis y ya (unos 20 minutos):
1. Crear un proyecto **nuevo y vacío** en https://supabase.com (plan gratis). No reutilices el de otro negocio: `setup.sql` se detiene con un aviso si encuentra tablas `clientes` o `citas` ajenas.
2. **SQL Editor**: pegar todo `supabase/setup.sql` y **Run** (para conservar los acentos: `LANG=en_US.UTF-8 pbcopy < supabase/setup.sql`). Se puede correr otra vez sin romper nada ni borrar datos.
3. **Authentication > Users > Add user** para el doctor (marca «Auto Confirm») y correr el `insert into perfiles_duenos…` del final de `setup.sql`. Después, apagar **Allow new users to sign up**.
4. **Project Settings > API Keys** (y el botón **Connect** para la URL): copiar la **Project URL** y la llave **publishable** (o «anon») a `cloud: { url, key }` en `js/profiles.js`. Esa llave es pública a propósito; **nunca** pongas la `secret` ni la `service_role`.
5. Correr `supabase/latido.sql` (con la URL y la llave) para que el plan gratis no se pause.
6. Subir los cambios. El panel queda en `…/#/<perfil>/panel` (guárdalo en favoritos; no hay enlace público a él).

**Consentimiento y avisos (`window.TARJETAS` en `js/profiles.js`):**
- Al crear su usuario el paciente debe marcar «Acepto el aviso de privacidad» (obligatorio, y la base lo exige también por su cuenta: sin eso no guarda nada). Se guarda cuándo y qué versión aceptó (`avisoVersion`: **súbela cuando cambies el texto de `privacidad.html`**).
- `avisos: []` (por defecto) = la web no ofrece avisos. Con `["correo"]` o `["correo", "whatsapp"]` aparecen, **sin marcar**, las casillas «Avisarme de mi cita por correo / WhatsApp», se pueden cambiar después en «Mi usuario» y el aviso de privacidad nombra a esos proveedores. Se encienden **solo cuando** la función, el dominio y (para WhatsApp) las plantillas de Meta ya funcionan: ver `supabase/LEEME.md`, partes 2 y 3.
- Cada cita nueva, confirmada, movida o cancelada deja filas en la tabla `avisos` (solo si el paciente dio su permiso) más un recordatorio 24 h antes. Una tarea de la base (`avisos.sql`) llama cada 5 minutos a la función `enviar-avisos` solo si hay algo pendiente.
- **El aviso de privacidad es un borrador**: lo debe revisar un abogado, y el domicilio, correo y teléfono que muestra son de muestra hasta que pongas los reales en el perfil.

**Qué protege la base de datos (comprobado con pruebas):**
- No se puede apartar una hora que se traslape con otra cita o bloqueo, ni aunque 10 personas la pidan al mismo tiempo.
- Nombre, teléfono y correo no se pueden leer desde la web pública; solo el dueño del perfil, con su cuenta. Los permisos están dados tabla por tabla (`grant`), como exige Supabase desde 2026 para los proyectos nuevos: el doctor solo puede leer citas y perfil, cambiar el estado de una cita y administrar bloqueos.
- Quien pide una cita puede verla, moverla o cancelarla con un secreto que solo vive en su teléfono (en la base solo queda su huella).
- Usuarios de clientes: la base los asigna (nunca se repiten, ni aunque 8 personas con el mismo nombre se registren a la vez). Los datos de los clientes no se pueden leer desde la web.
- Volver a entrar en otro teléfono pide **usuario + celular**; tras 5 intentos fallidos se bloquea 15 minutos. Al entrar en otro teléfono, el anterior deja de tener acceso hasta que vuelva a entrar.
- Máximo 5 usuarios por celular y 3 citas pendientes por celular, y solo se aceptan perfiles que ya tienen dueño.
- Una falla en los avisos nunca impide agendar una cita.
- Las horas siempre son las del consultorio (`tz` en el perfil, por defecto Guadalajara), sin importar desde dónde las vea el visitante.

**Cosas a tener en cuenta:**
- El plan gratis de Supabase **pausa el proyecto si casi no hay actividad durante 7 días**. `supabase/latido.sql` lo evita llamando a la base 3 veces al día (`ping()`). Sin correrlo, la web cae al modo de mensajes hasta que reactives el proyecto. Hay un respaldo opcional con cron-job.org en `supabase/LEEME.md`.
- Mientras no se encienda el correo o WhatsApp automático, el consultorio ve las citas nuevas en su panel (se actualiza solo cada 30 segundos) y en cada cita hay un botón de WhatsApp que abre el chat con el mensaje armado.
- Atender un derecho de cancelación de un paciente (borrar sus datos) lleva una receta en `supabase/LEEME.md`: borrar solo al usuario no basta, porque cada cita guarda su propia copia de los datos.
- Los archivos SQL, la función y la web están probados contra un Postgres local y con servicios simulados. **Aún no se han corrido en un Supabase real, ni con Resend o WhatsApp de verdad.**

## Sin la nube
Sin `cloud` la cita se guarda solo en el teléfono de quien la pide y le llega al profesional por WhatsApp o correo, que es quien la confirma. Los horarios salen del horario del perfil, no de una agenda compartida.
