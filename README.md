# Tarjeta digital

Una tarjeta física (con QR o NFC) abre esta web: **presentación**, **currículum útil**, **cita en 4 pasos** y la **tarjeta** con todos los datos de contacto. Todo en una pantalla a la vez, fondo blanco, contenedores suaves.

## Probar
```
cd ~/Documents/tarjetas
python3 -m http.server 8771
```
Abre http://localhost:8771 (cada persona tiene su propia dirección: `#/martinalexei`, `#/abogada`, `#/disenador`).

## Archivos
| Archivo | Qué es |
|---|---|
| `index.html` | La tarjeta digital (4 pestañas) |
| `tarjeta.html` | Tarjeta física de 9 × 5 cm (frente y reverso con el QR) para imprimir o guardar en PDF |
| `js/profiles.js` | **Los datos de cada cliente** y los ajustes del sitio (`window.TARJETAS`) |
| `js/app.js` | Lógica: rutas, currículum, cita en 4 pasos, vCard, calendario |
| `js/tiempo.js` | Horas en la zona del consultorio |
| `js/nube.js` | Conexión con Supabase (agenda compartida y sesión del consultorio) |
| `js/panel.js` | Panel del consultorio (`#/<perfil>/panel`) |
| `supabase/setup.sql` | Base de datos de la agenda: tablas, reglas de seguridad y funciones |
| `js/qr.js` | Generador de QR propio (sin librerías); comprobado con lector real hasta 209 caracteres |
| `css/styles.css` | Diseño |

## Agregar un cliente
1. En `js/profiles.js` copia un bloque, cambia la clave y `slug`, y llena los datos.
2. Su tarjeta queda en `…/#/<slug>`; su cita directa en `…/#/<slug>/cita`.
3. Abre `tarjeta.html#/<slug>` para imprimir su tarjeta física.
4. Campos vacíos (por ejemplo `whatsapp`) se ocultan solos.
5. Al entregar, pon `demo:false` en `window.TARJETAS` para ocultar los perfiles de ejemplo, y escribe la dirección pública final en `baseUrl` **antes de imprimir** (el QR queda fijo).

## Qué hace cada parte
- **Presentación**: nombre grande, a qué te dedicas, cifras y accesos rápidos (llamar, WhatsApp, correo, guardar contacto, compartir).
- **Currículum**: qué hago · dónde estudié · trabajos · empresas con las que he trabajado.
- **Cita**: servicio → día y hora → tus datos → confirmar. Se agrega al calendario (Google o .ics), se puede reprogramar o cancelar, y con la agenda compartida muestra si el consultorio ya la confirmó.
- **Panel** (`#/<perfil>/panel`, con cuenta): citas próximas, confirmar, cancelar, bloquear horarios e historial.
- **Tarjeta**: tarjeta que gira con QR, teléfono/correo/web/dirección (tocar = acción, ícono = copiar), redes y datos de la empresa. "Guardar en mis contactos" descarga un .vcf.

## Agenda compartida (Supabase)
Con esto dos personas ya no pueden pedir la misma hora, el consultorio ve todas las citas en su panel y puede confirmarlas, cancelarlas o bloquear horarios.
Si no lo conectas (o si falla el internet), la web sigue funcionando: la cita se guarda en el teléfono de quien la pide y se envía por WhatsApp o correo.

**Conectarla (una vez, unos 10 minutos):**
1. En https://supabase.com crea una cuenta y un proyecto nuevo (plan gratis). Guarda la contraseña de la base.
2. **SQL Editor > New query**: pega todo `supabase/setup.sql` y dale **Run**. Se puede correr otra vez sin romper nada.
3. **Authentication > Users > Add user**: el correo y la contraseña con los que el consultorio entrará a su panel (marca "Auto confirm").
4. **SQL Editor**: corre el `insert into perfiles_duenos…` del final de `setup.sql`, con ese correo y el nombre del perfil (por ejemplo `martinalexei`). Un correo puede administrar varios perfiles; cada perfil solo ve lo suyo.
5. **Authentication > Sign In / Providers**: apaga **Allow new users to sign up** (nadie más debe poder crear cuentas).
6. **Project Settings > API**: copia la **Project URL** y la llave **publishable** (o "anon"). Pégalas en `js/profiles.js`, en `cloud: { url, key }`. Esa llave es pública a propósito; **nunca** pongas la `service_role`.
7. Sube los cambios. El panel queda en `…/#/<perfil>/panel` (guárdalo en favoritos; no hay enlace público a él).

**Qué protege la base de datos (comprobado con pruebas):**
- No se puede apartar una hora que se traslape con otra cita o bloqueo, ni aunque 10 personas la pidan al mismo tiempo.
- Nombre, teléfono y correo no se pueden leer desde la web pública; solo el dueño del perfil, con su cuenta.
- Quien pide una cita puede verla, moverla o cancelarla con un código secreto que solo vive en su teléfono.
- Máximo 3 citas pendientes por teléfono, y solo se aceptan perfiles que ya tienen dueño.
- Las horas siempre son las del consultorio (`tz` en el perfil, por defecto Guadalajara), sin importar desde dónde las vea el visitante.

**Dos cosas a tener en cuenta:**
- El plan gratis de Supabase **pausa el proyecto tras 7 días sin actividad**. Si pasa, la web cae al modo de mensajes hasta que lo reactives. Un aviso automático semanal lo evita: una tarea en cron-job.org que haga `POST {url}/rest/v1/rpc/agenda_ocupadas` con el encabezado `apikey` y el cuerpo `{"p_perfil":"martinalexei","p_desde":"2026-01-01T00:00:00Z","p_hasta":"2026-01-02T00:00:00Z"}`.
- No hay correo ni WhatsApp automático al consultorio cuando entra una cita: la ve en el panel (se actualiza solo cada 30 segundos). Quien agenda puede, además, avisar por WhatsApp con un botón.

## Sin la nube
Sin `cloud` la cita se guarda solo en el teléfono de quien la pide y le llega al profesional por WhatsApp o correo, que es quien la confirma. Los horarios salen del horario del perfil, no de una agenda compartida.
