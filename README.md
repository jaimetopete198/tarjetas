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
| `supabase/setup.sql` | Base de datos de la agenda: tablas, reglas de seguridad y funciones |
| `js/qr.js` | Generador de QR propio (sin librerías); comprobado con lector real hasta 209 caracteres |
| `css/styles.css` | Diseño (Inter para el texto y Playfair Display, serif, para rótulos, fechas y pestañas) |
| `assets/logo.svg`, `assets/favicon.svg` | Logo de MARTINALEXEI (encabezado) y favicon; se asignan en el perfil con `logo` y `favicon` |
| `assets/historias/` | Fotos y videos de las historias del carrusel del Perfil (se crea al subir la primera; ver «Historias») |

## Agregar un cliente
1. En `js/profiles.js` copia un bloque, cambia la clave y `slug`, y llena los datos.
2. Su tarjeta queda en `…/#/<slug>`; su cita directa en `…/#/<slug>/cita`.
3. Abre `tarjeta.html#/<slug>` para imprimir su tarjeta física.
4. Campos vacíos (por ejemplo `whatsapp`) se ocultan solos.
5. Al entregar, escribe la dirección pública final en `baseUrl` **antes de imprimir** (el QR queda fijo). Si el sitio es de una sola persona, pon su clave en `only`.

## Qué hace cada parte
- **Encabezado** bajito (67 px en laptop, 56 en teléfono): el logo de MARTINALEXEI **centrado** y chico y, a la derecha, el ícono de usuario (Mi usuario). Al bajar no lleva línea: solo una sombra apenas visible que da un poco de profundidad.
- **Pestañas flotantes**, centradas abajo y sin contenedor: **Perfil**, **Nueva Cita** y **Contacto**, en la letra de los títulos (Inter), chicas y en gris claro; la elegida va en negritas y en negro. En teléfono se esconden mientras escribes en un formulario.
- **Mi usuario** (ícono del encabezado, `#/<perfil>/cuenta`): login rápido para el paciente con nombre, apellido, celular y correo. El usuario se arma solo: **nombre + 2 primeras letras del apellido** (Ana Pérez → `anape`). Si ya existe, se añade la siguiente letra: `anaper`, `anapere`… y si el apellido se acaba, un número. Con el usuario ya no se vuelven a escribir los datos al agendar.
- **Perfil** (`#/<perfil>`): de arriba abajo, tres bloques.
  1. **Presentación**: nombre grande, la frase (`tagline`; cada oración va en su propio renglón), cifras (`stats`: hoy 7+ años, 500+ tratamientos y 4.9 en Google) y accesos rápidos: llamar, WhatsApp, correo, guardar contacto, compartir.
  2. **Historias**: un carrusel giratorio de pantallas con forma de celular (9:16), como lo que se sube a Instagram. En laptop y tableta horizontal se ven **4 de frente y 1 a cada lado**, más lejos, más chica y difuminada; en tableta vertical y teléfono, 2 de frente y 1 a cada lado (en teléfono las de los lados asoman por la orilla). Gira sola cada 3.6 s (se detiene al pasar el mouse, al enfocarlo con el teclado, al arrastrar o si el visitante pidió menos movimiento) y también con el dedo o el mouse (arrastrar), con las flechas de abajo, con ← → del teclado o tocando una pantalla de los lados.
  3. **Currículum**: qué hago · dónde estudié · trabajos · empresas con las que he trabajado, en letra serif y sin números; la raya de la izquierda se desliza a la sección elegida (en teléfono son pestañas con subrayado que se deslizan de lado). Una sección sin datos se oculta sola, y si no hay ninguna desaparece también el bloque y el enlace «Currículum ↓».

  `#/<perfil>/cv` abre directo en el currículum; las direcciones anteriores `#/<perfil>/inicio` también siguen funcionando.

### Historias (`stories` en el perfil)
Cada historia es `{ title, icon, tone }` y se ve como **pantalla de muestra** (degradado suave con su título); con `src` se vuelve la foto o el video de verdad:
```js
stories: [
  { title: "Limpieza", icon: "sparkle", tone: 0 },                        // muestra
  { src: "assets/historias/01.jpg", title: "Mi consultorio" },            // foto (.jpg .png .webp)
  { src: "assets/historias/02.mp4", poster: "assets/historias/02.jpg" },  // video (.mp4 .webm .mov), sin sonido y en bucle
]
```
- Pon los archivos en `assets/historias/`. Lo ideal es **vertical 9:16** (por ejemplo 1080 × 1920); si no, se recorta al centro. Un video se reproduce solo mientras su pantalla va de frente y la sección se ve.
- Con menos de 8 historias se repiten para que el giro dé la vuelta completa. Sin `stories` (o vacío) el bloque no aparece.
- Hoy el perfil trae 8 **pantallas de muestra**: cámbialas por las reales antes de entregar. Aún no existe visor a pantalla completa al tocar una historia.
- **Nueva Cita**: servicio → día y hora → tu usuario (crearlo o confirmar que eres tú) → confirmar. Los días van en un **carrusel centrado**: el día elegido siempre queda en medio, con los vecinos a los lados más chicos y más claros (flechas, arrastrar, flechas del teclado o tocar el día de al lado; en teléfono sin flechas). Las horas van todas juntas, en orden, centradas y en filas parejas (siete caben en una; en teléfono, cuatro y tres). Al pie del primer paso hay un aviso discreto «Urgencia dental: contáctanos» (lleva a WhatsApp si está puesto; si no, a llamar; y sin datos, a la pestaña Contacto). Se agrega al calendario (Google o .ics), se puede reprogramar o cancelar, y con la agenda compartida muestra si el consultorio ya la confirmó.
- **Panel** (`#/<perfil>/panel`, con cuenta): citas próximas, confirmar, cancelar, bloquear horarios e historial.
- **Contacto** (`#/<perfil>/contacto`), con el título «¡Contáctanos!» (29 % más chico que antes): tarjeta que gira con QR, teléfono/correo/web/dirección (tocar = acción, ícono = copiar), redes y datos de la empresa. "Guardar en mis contactos" descarga un .vcf.

## Servicios y horario
Todo vive en el perfil (`js/profiles.js`):
- `services`: la lista, en el orden en que se muestra (`id`, `name`, `desc`, `duration` en minutos, `price`, `icon`). En el primer paso de Nueva Cita cada servicio se ve con su nombre, su descripción corta (`desc`; si falta, se muestra la duración) y el precio (en teléfono, el precio va debajo del texto). Íconos disponibles: `sparkle`, `sun`, `tooth`, `cross`, `check`, `alert`, `file`, `building`, `globe`, `play`.
- Servicios actuales: Limpieza dental y valoración clínica · Blanqueamiento dental profesional · Colocación de implantes dentales · Cirugía oral y extracciones dentales.
- `schedule`: por día de la semana (1 = lunes … 6 = sábado, 0 = domingo), uno o varios bloques `[abre, cierra]`. Con pausa para comer: `1: [[9, 14], [16, 18]]`; con un solo bloque: `6: [9, 14]`. Un día que no aparece es de descanso.
- `slot`: cada cuántos minutos arranca una hora (60 = un cliente por hora); `lead`: horas mínimas de anticipación; `ahead`: cuántos días hacia adelante se puede agendar (28 si no se pone).
- Las horas de todos los bloques salen juntas y en orden, sin separar mañana y tarde.
- Horario actual del Dr. Martin Alexei: lunes a viernes de 9:00 a 14:00 y de 16:00 a 18:00 (arrancan 9, 10, 11, 12, 13 y 16, 17), sábado de 9:00 a 14:00. El texto de la pestaña Contacto sale de `hours` y de la fila «Horario» de `business`: cámbialos junto con `schedule`.

## Agenda compartida (Supabase)
Con esto dos personas ya no pueden pedir la misma hora, el consultorio ve todas las citas en su panel y puede confirmarlas, cancelarlas o bloquear horarios.
Si no lo conectas (o si falla el internet), la web sigue funcionando: la cita se guarda en el teléfono de quien la pide y se envía por WhatsApp o correo.

**Conectarla (una vez, unos 10 minutos):**
1. En https://supabase.com crea una cuenta y un proyecto nuevo (plan gratis). Guarda la contraseña de la base.
2. **SQL Editor > New query**: pega todo `supabase/setup.sql` y dale **Run**. Se puede correr otra vez sin romper nada. (Si ya habías corrido una versión anterior de este archivo, vuelve a correrlo completo: reemplaza la función de reservar.)
3. **Authentication > Users > Add user**: el correo y la contraseña con los que el consultorio entrará a su panel (marca "Auto confirm").
4. **SQL Editor**: corre el `insert into perfiles_duenos…` del final de `setup.sql`, con ese correo y el nombre del perfil (por ejemplo `martinalexei`). Un correo puede administrar varios perfiles; cada perfil solo ve lo suyo.
5. **Authentication > Sign In / Providers**: apaga **Allow new users to sign up** (nadie más debe poder crear cuentas).
6. **Project Settings > API**: copia la **Project URL** y la llave **publishable** (o "anon"). Pégalas en `js/profiles.js`, en `cloud: { url, key }`. Esa llave es pública a propósito; **nunca** pongas la `service_role`.
7. Sube los cambios. El panel queda en `…/#/<perfil>/panel` (guárdalo en favoritos; no hay enlace público a él).

**Qué protege la base de datos (comprobado con pruebas):**
- No se puede apartar una hora que se traslape con otra cita o bloqueo, ni aunque 10 personas la pidan al mismo tiempo.
- Nombre, teléfono y correo no se pueden leer desde la web pública; solo el dueño del perfil, con su cuenta.
- Quien pide una cita puede verla, moverla o cancelarla con un secreto que solo vive en su teléfono (en la base solo queda su huella).
- Usuarios de clientes: la base los asigna (nunca se repiten, ni aunque 8 personas con el mismo nombre se registren a la vez). Los datos de los clientes no se pueden leer desde la web.
- Volver a entrar en otro teléfono pide **usuario + celular**; tras 5 intentos fallidos se bloquea 15 minutos. Al entrar en otro teléfono, el anterior deja de tener acceso hasta que vuelva a entrar.
- Máximo 5 usuarios por celular y 3 citas pendientes por celular, y solo se aceptan perfiles que ya tienen dueño.
- Las horas siempre son las del consultorio (`tz` en el perfil, por defecto Guadalajara), sin importar desde dónde las vea el visitante.

**Dos cosas a tener en cuenta:**
- El plan gratis de Supabase **pausa el proyecto tras 7 días sin actividad**. Si pasa, la web cae al modo de mensajes hasta que lo reactives. Un aviso automático semanal lo evita: una tarea en cron-job.org que haga `POST {url}/rest/v1/rpc/agenda_ocupadas` con el encabezado `apikey` y el cuerpo `{"p_perfil":"martinalexei","p_desde":"2026-01-01T00:00:00Z","p_hasta":"2026-01-02T00:00:00Z"}`.
- No hay correo ni WhatsApp automático al consultorio cuando entra una cita: la ve en el panel (se actualiza solo cada 30 segundos). Quien agenda puede, además, avisar por WhatsApp con un botón.

## Sin la nube
Sin `cloud` la cita se guarda solo en el teléfono de quien la pide y le llega al profesional por WhatsApp o correo, que es quien la confirma. Los horarios salen del horario del perfil, no de una agenda compartida.
