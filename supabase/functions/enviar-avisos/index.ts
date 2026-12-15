/* ============================================================
   ENVIAR AVISOS · función de Supabase (Edge Function, Deno)
   Manda por correo (Resend) y por WhatsApp (API de WhatsApp Business de Meta)
   lo que la base dejó en la cola "avisos": solicitud, confirmación, cambio,
   cancelación y recordatorio 24 h antes. Solo a quien dio su permiso.

   La llama una tarea programada de la base (supabase/avisos.sql) cada 5 minutos
   y SOLO cuando hay algo pendiente. No la llama nadie más: exige el encabezado
   x-cron-secret con el secreto CRON_SECRET.

   Qué canal se usa depende de los secretos que le pongas (Edge Functions >
   Secrets). Si falta lo de un canal, esos avisos se marcan "omitido" y no pasa
   nada más. Ver supabase/LEEME.md.
   ============================================================ */

type Tipo = "solicitud" | "confirmada" | "cambio" | "cancelada" | "recordatorio";
type Aviso = { id: number; canal: "correo" | "whatsapp"; tipo: Tipo; nombre: string; telefono: string; correo: string | null; servicio: string; inicio: string; codigo: string };
type Estado = "enviado" | "omitido" | "reintentar" | "error";
type Resultado = { estado: Estado; detalle: string };
type Respuesta = { data: unknown; error: { message: string } | null };
type Db = { rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<Respuesta> };
type Deps = { env: Record<string, string | undefined>; fetch: typeof fetch; db: Db; pausa?: (ms: number) => Promise<void> };
type Cfg = ReturnType<typeof leerCfg>;

function leerCfg(env: Deps["env"]) {
  return {
    nombre: env.CONSULTORIO_NOMBRE || "el consultorio",
    direccion: env.CONSULTORIO_DIRECCION || "",
    sitio: env.SITIO_URL || "",
    tz: env.CONSULTORIO_TZ || "America/Mexico_City",
    responderA: env.CONSULTORIO_CORREO || "",
    resendKey: env.RESEND_API_KEY || "",
    mailFrom: env.MAIL_FROM || "", // por ejemplo: Dr. Martin Alexei <citas@tudominio.com> (el dominio debe estar verificado en Resend)
    waToken: env.WA_TOKEN || "",
    waPhoneId: env.WA_PHONE_ID || "",
    waLang: env.WA_LANG || "es_MX",
    waGraph: env.WA_GRAPH_VERSION || "v21.0",
    waPlantilla: (t: Tipo) => env["WA_PLANTILLA_" + t.toUpperCase()] || "cita_" + t,
  };
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const primerNombre = (n: string) => String(n || "").trim().split(/\s+/)[0] || "";
const recorta = (s: unknown, n = 140) => String(s ?? "").replace(/\s+/g, " ").slice(0, n);

/* comparación que no revela cuántas letras acertaste */
function iguales(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let dif = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) dif |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return dif === 0;
}

/* "miércoles 16 de diciembre, 9:00" en la hora del consultorio, sin importar dónde corra la función */
export function cuando(iso: string, tz: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat("es-MX", { timeZone: tz, weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hourCycle: "h23" }).formatToParts(d)) p[x.type] = x.value;
  return `${p.weekday} ${p.day} de ${p.month}, ${+p.hour}:${p.minute}`;
}

/* WhatsApp pide el número con lada de país: México = 52 + 10 dígitos */
export function numeroWA(tel: string): string {
  const d = String(tel || "").replace(/\D/g, "");
  if (/^521\d{10}$/.test(d)) return "52" + d.slice(3);
  if (d.length === 10) return "52" + d;
  return d;
}

const ASUNTO: Record<Tipo, string> = {
  solicitud: "Recibimos tu solicitud de cita",
  confirmada: "Tu cita está confirmada",
  cambio: "Actualizamos tu cita",
  cancelada: "Tu cita fue cancelada",
  recordatorio: "Te recordamos tu cita de mañana",
};

function intro(a: Aviso, c: Cfg): string {
  const n = primerNombre(a.nombre);
  switch (a.tipo) {
    case "solicitud": return `Hola ${n}, recibimos tu solicitud de cita. ${c.nombre} la revisará y te la confirmará pronto.`;
    case "confirmada": return `Hola ${n}, tu cita está confirmada. Te esperamos.`;
    case "cambio": return `Hola ${n}, actualizamos el horario de tu cita. Quedó pendiente de confirmación.`;
    case "cancelada": return `Hola ${n}, tu cita fue cancelada. Si quieres agendar otra, puedes hacerlo cuando gustes.`;
    default: return `Hola ${n}, te recordamos tu cita de mañana.`;
  }
}

/* el correo: texto simple y una versión con un poco de diseño, las dos con los mismos datos */
export function armarCorreo(a: Aviso, c: Cfg): { asunto: string; texto: string; html: string } {
  const filas: [string, string][] = [["Servicio", a.servicio], ["Cuándo", cuando(a.inicio, c.tz)]];
  if (c.direccion && a.tipo !== "cancelada") filas.push(["Dónde", c.direccion]);
  if (a.codigo) filas.push(["Código de tu cita", a.codigo]);
  const pie: string[] = [];
  if (a.tipo !== "cancelada" && c.sitio) pie.push(`Si no puedes asistir, cancela o cambia tu cita desde ${c.sitio}`);
  pie.push(`Recibes este correo porque pediste avisos de tu cita.${c.sitio ? ` Para dejar de recibirlos, entra a «Mi usuario» en ${c.sitio}.` : ""}`);
  const texto = [intro(a, c), "", ...filas.map(([k, v]) => `${k}: ${v}`), "", ...pie, "", c.nombre].join("\n");
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#ffffff">
<div style="font-family:Inter,Helvetica,Arial,sans-serif;color:#111114;max-width:520px;margin:0 auto;padding:32px 22px">
<p style="font-family:Georgia,'Times New Roman',serif;letter-spacing:.2em;font-size:12px;text-transform:uppercase;color:#6f6f78;margin:0 0 26px">${esc(c.nombre)}</p>
<p style="font-size:18px;line-height:1.55;margin:0 0 22px">${esc(intro(a, c))}</p>
<table role="presentation" style="border-collapse:collapse;width:100%;margin:0 0 24px">${filas.map(([k, v]) => `<tr><td style="padding:10px 0;border-top:1px solid #ececee;color:#6f6f78;font-size:12px;letter-spacing:.12em;text-transform:uppercase;width:42%">${esc(k)}</td><td style="padding:10px 0;border-top:1px solid #ececee;font-size:15px">${esc(v)}</td></tr>`).join("")}</table>
${pie.map((l) => `<p style="font-size:13px;line-height:1.5;color:#6f6f78;margin:0 0 8px">${esc(l)}</p>`).join("")}
</div></body></html>`;
  return { asunto: ASUNTO[a.tipo], texto, html };
}

async function enviarCorreo(a: Aviso, c: Cfg, f: typeof fetch): Promise<Resultado> {
  if (!c.resendKey || !c.mailFrom) return { estado: "omitido", detalle: "correo sin configurar" };
  if (!a.correo) return { estado: "omitido", detalle: "la cita no tiene correo" };
  const m = armarCorreo(a, c);
  const r = await f("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${c.resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: c.mailFrom, to: [a.correo], subject: m.asunto, text: m.texto, html: m.html, ...(c.responderA ? { reply_to: c.responderA } : {}) }),
  });
  return mapear(r, "Resend");
}

async function enviarWhatsApp(a: Aviso, c: Cfg, f: typeof fetch): Promise<Resultado> {
  if (!c.waToken || !c.waPhoneId) return { estado: "omitido", detalle: "WhatsApp sin configurar" };
  const to = numeroWA(a.telefono);
  if (to.length < 11) return { estado: "omitido", detalle: "celular no válido" };
  // WhatsApp solo deja iniciar la conversación con plantillas aprobadas por Meta (ver supabase/LEEME.md)
  const r = await f(`https://graph.facebook.com/${c.waGraph}/${c.waPhoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.waToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to, type: "template",
      template: {
        name: c.waPlantilla(a.tipo), language: { code: c.waLang },
        components: [{ type: "body", parameters: [primerNombre(a.nombre), cuando(a.inicio, c.tz), a.servicio].map((text) => ({ type: "text", text })) }],
      },
    }),
  });
  return mapear(r, "WhatsApp");
}

/* 2xx = enviado · 429 y 5xx = se vuelve a intentar · el resto de 4xx = error (por ejemplo, un correo inválido) */
async function mapear(r: Response, quien: string): Promise<Resultado> {
  let cuerpo: any = null;
  try { cuerpo = await r.json(); } catch { /* sin cuerpo */ }
  if (r.ok) return { estado: "enviado", detalle: `${quien} ${recorta(cuerpo?.id ?? cuerpo?.messages?.[0]?.id ?? "ok", 60)}` };
  const msg = recorta(cuerpo?.message ?? cuerpo?.error?.message ?? cuerpo?.error ?? "");
  return { estado: r.status === 429 || r.status >= 500 ? "reintentar" : "error", detalle: `${quien} ${r.status} ${msg}`.trim() };
}

export async function handler(req: Request, d: Deps): Promise<Response> {
  const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "método no permitido" }, 405);
  const secreto = d.env.CRON_SECRET || "";
  if (secreto.length < 16) return json({ error: "falta CRON_SECRET (mínimo 16 caracteres)" }, 500);
  if (!iguales(req.headers.get("x-cron-secret") || "", secreto)) return json({ error: "no autorizado" }, 401);

  const t = await d.db.rpc("avisos_tomar", { p_max: 20 });
  if (t.error) return json({ error: "no pude leer la cola de avisos: " + recorta(t.error.message) }, 500);
  const lista = (Array.isArray(t.data) ? t.data : []) as Aviso[];
  const cfg = leerCfg(d.env);
  const pausa = d.pausa || ((ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)));
  const resumen = { tomados: lista.length, enviado: 0, omitido: 0, reintentar: 0, error: 0, sinAnotar: 0 };

  for (const a of lista) {
    let r: Resultado;
    try { r = a.canal === "correo" ? await enviarCorreo(a, cfg, d.fetch) : await enviarWhatsApp(a, cfg, d.fetch); }
    catch (e) { r = { estado: "reintentar", detalle: "falló la conexión: " + recorta(e, 100) }; }
    resumen[r.estado]++;
    // anotar el resultado es lo que evita que un aviso se mande dos veces: se insiste unas veces
    let anotado = false;
    for (let i = 0; i < 3 && !anotado; i++) {
      const x = await d.db.rpc("avisos_resultado", { p_id: a.id, p_estado: r.estado, p_detalle: r.detalle });
      anotado = !x.error;
      if (!anotado) await pausa(400 * (i + 1));
    }
    if (!anotado) resumen.sinAnotar++;
  }
  console.log(JSON.stringify(resumen));
  return json(resumen);
}

/* arranque en Supabase (en las pruebas no existe "Deno", así que no entra) */
const D = (globalThis as any).Deno;
if (D && typeof D.serve === "function") {
  const { createClient } = await import("npm:@supabase/supabase-js@2");
  let llave = "";
  try { llave = JSON.parse(D.env.get("SUPABASE_SECRET_KEYS") || "{}")["default"] || ""; } catch { /* sigue con la llave anterior */ }
  if (!llave) llave = D.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const db = createClient(D.env.get("SUPABASE_URL"), llave, { auth: { persistSession: false, autoRefreshToken: false } });
  D.serve((req: Request) => handler(req, { env: D.env.toObject(), fetch, db: db as unknown as Db }));
}
