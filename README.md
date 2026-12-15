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
- **Cita**: servicio → día y hora → tus datos → confirmar. Después se envía por WhatsApp o correo, se agrega al calendario (Google o .ics) y se puede reprogramar o cancelar.
- **Tarjeta**: tarjeta que gira con QR, teléfono/correo/web/dirección (tocar = acción, ícono = copiar), redes y datos de la empresa. "Guardar en mis contactos" descarga un .vcf.

## Límite importante: la agenda
No hay servidor. La cita se guarda en el teléfono de quien la pide y le llega al profesional por WhatsApp o correo, que es quien la confirma. Los horarios abiertos salen del horario del perfil, no de una agenda compartida (no sabe qué horas ya tomaron otros).
Para una agenda compartida hace falta una base de datos (por ejemplo Supabase): ahí se guardarían las citas y se ocultarían las horas ocupadas.
