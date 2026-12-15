/* ============================================================
   PERFILES · cada tarjeta física (NFC / QR) abre uno de estos.
   La dirección de la tarjeta es  https://tu-sitio/#/<slug>
   Para un cliente nuevo: copia un bloque, cambia el slug y los datos.
   Campos vacíos ("") se ocultan solos (por ejemplo whatsapp).
   ============================================================ */
window.PROFILES = {

  martinalexei: {
    slug: "martinalexei", accent: "#82786D",
    name: "Dr. Martin Alexei", initials: "MA",
    logo: "assets/logo.svg", favicon: "assets/favicon.svg",
    photo: "assets/doctor.jpg",
    role: "Cirujano dentista", specialty: "Estética y rehabilitación oral",
    company: "MARTINALEXEI", city: "Guadalajara, Jal.",
    tagline: "Detrás de cada sonrisa hay una historia. Cuidarla es mi especialidad.",
    phone: "+52 33 0000 0000", whatsapp: "", email: "contacto@martinalexei.mx",
    web: "https://martinalexei.pages.dev/",
    address: "Av. Ejemplo 123, Col. Centro, Guadalajara, Jal.", mapQuery: "Guadalajara, Jalisco",
    hours: "Lun–Vie 9:00–14:00 y 16:00–18:00 · Sáb 9:00–14:00",
    social: [
      { k: "instagram", label: "Instagram", handle: "@martinalexei", url: "https://www.instagram.com/martinalexei" },
      { k: "linkedin", label: "LinkedIn", handle: "Martin Alexei", url: "https://www.linkedin.com/" },
      { k: "globe", label: "Sitio web", handle: "martinalexei", url: "https://martinalexei.pages.dev/" }
    ],
    business: [["Empresa", "MARTINALEXEI Odontología"], ["Giro", "Salud dental estética"], ["Cédula", "0000000"], ["Dirección", "Av. Ejemplo 123, Guadalajara"], ["Horario", "Lun–Vie 9–14 h y 16–18 h · Sáb 9–14 h"]],
    stats: [["7+", "años"], ["1000+", "tratamientos"], ["4.9", "en Google"]],
    does: "Diseño sonrisas con tecnología digital: blanqueamiento, carillas, ortodoncia invisible e implantes.",
    skills: ["Estética dental", "Ortodoncia invisible", "Implantes", "Urgencias"],
    /* Misión y Visión: dos párrafos breves. El primero, quién soy y qué me apasiona. El segundo, la misión y la visión
       («Mi misión» y «Mi visión», o «Misión:» y «Visión:», salen en negritas). Textos REALES, dados por el doctor el 15 dic 2026. */
    about: [
      "Mi pasión por la odontología nace de comprender el valor de una sonrisa. Integro experiencia clínica, tecnología avanzada y atención personalizada para preservar la salud, recuperar la funcionalidad y transformar sonrisas con naturalidad.",
      "Mi misión es brindar una atención odontológica basada en la excelencia, la confianza y la ética profesional. Mi visión es contribuir a una odontología más humana, innovadora y comprometida con el bienestar de cada paciente."
    ],
    /* Formación: una línea de tiempo (se ordena sola por año). "kind" (opcional) es una etiqueta chica arriba del año, por ejemplo kind: "Posgrado". */
    studies: [
      { year: "2014", title: "Especialidad en Rehabilitación Oral", school: "Universidad de Guadalajara" },
      { year: "2012", title: "Cirujano Dentista", school: "Universidad de Guadalajara" },
      { year: "2018", title: "Certificación en alineadores invisibles", school: "Instituto de Ortodoncia Digital" }
    ],
    /* Trabajos: carrusel de fotos verticales (3:4). Cada una lleva su "img"; abajo se lee el título y "type · year · result".
       Las fotos de muestra salen de assets/trabajos/. Para poner las reales, súbelas ahí (vertical 3:4, unos 720×960 px, sin texto encima)
       y cambia las rutas. Sin ninguna "img" se muestra una lista. */
    works: [
      { img: "assets/trabajos/01-sonrisa.jpg", title: "Diseño de sonrisa completo", type: "Carillas de porcelana", year: "2026", result: "8 piezas en 2 citas" },
      { img: "assets/trabajos/02-blanqueamiento.jpg", title: "Blanqueamiento profesional", type: "Estética", year: "2026", result: "6 tonos más claro en 1 sesión" },
      { img: "assets/trabajos/03-implantes.jpg", title: "Rehabilitación con implantes", type: "Cirugía guiada", year: "2025", result: "Resultado natural y duradero" },
      { img: "assets/trabajos/04-alineadores.jpg", title: "Ortodoncia invisible", type: "Alineadores", year: "2026", result: "Sonrisa alineada sin brackets" },
      { img: "assets/trabajos/05-diagnostico.jpg", title: "Planeación digital", type: "Diagnóstico por imagen", year: "2025", result: "Cada caso, a la medida" }
    ],
    /* Clientes: frases de pacientes, una a la vez y en grande. Lo que va entre *asteriscos* sale resaltado.
       OJO: son frases de MUESTRA, se cambian por las de pacientes reales (con su permiso). */
    reviews: [
      { q: "Llegué con miedo al dentista y salí con una sonrisa nueva. *El trato del doctor* es lo que hace la diferencia.", name: "Mariana R.", tag: "Diseño de sonrisa" },
      { q: "Nunca me sentí apurada. Me explicó todo con calma y *me trató como persona*, no como un paciente más.", name: "Sofía M.", tag: "Blanqueamiento" },
      { q: "Puntual, claro y muy humano. Mis implantes quedaron *tan naturales* que nadie lo nota.", name: "Luis Carlos H.", tag: "Implantes" },
      { q: "Por fin un consultorio donde *te escuchan* antes de tocarte. Volvería mil veces.", name: "Daniela P.", tag: "Ortodoncia invisible" }
    ],
    /* Historias: carrusel giratorio de pantallas de celular. Videos verticales cortos y sin audio en assets/historias/.
       Los de ahora son de banco libre (Mixkit, licencia libre): cámbialos por los reels propios con el mismo formato:
       { src: "assets/historias/02.mp4", poster: "assets/historias/02.jpg" }   o una foto: { src: "assets/historias/01.jpg" } */
    stories: [
      { title: "Limpieza", src: "assets/historias/limpieza.mp4", poster: "assets/historias/limpieza.jpg" },
      { title: "Diagnóstico", src: "assets/historias/diagnostico.mp4", poster: "assets/historias/diagnostico.jpg" },
      { title: "Tu primera visita", src: "assets/historias/primera-visita.mp4", poster: "assets/historias/primera-visita.jpg" },
      { title: "Tecnología digital", src: "assets/historias/tecnologia.mp4", poster: "assets/historias/tecnologia.jpg" },
      { title: "Procedimientos", src: "assets/historias/procedimientos.mp4", poster: "assets/historias/procedimientos.jpg" },
      { title: "El consultorio", src: "assets/historias/consultorio.mp4", poster: "assets/historias/consultorio.jpg" },
      { title: "Revisión", src: "assets/historias/revision.mp4", poster: "assets/historias/revision.jpg" },
      { title: "Cuidado diario", src: "assets/historias/cuidado.mp4", poster: "assets/historias/cuidado.jpg" }
    ],
    services: [
      { id: "lim", name: "Limpieza dental y valoración clínica", desc: "Prevención, diagnóstico y cuidado de la salud bucal.", duration: 60, price: "Desde $800", icon: "sparkle" },
      { id: "blq", name: "Blanqueamiento dental profesional", desc: "Tratamiento estético del color dental.", duration: 60, price: "Desde $3,500", icon: "sun" },
      { id: "imp", name: "Colocación de implantes dentales", desc: "Sustitución de piezas dentales perdidas.", duration: 60, price: "Desde $1,200", icon: "tooth" },
      { id: "cir", name: "Cirugía oral y extracciones dentales", desc: "Procedimientos quirúrgicos bucodentales.", duration: 60, price: "Desde $1,500", icon: "cross" }
    ],
    /* Horario: cada día puede tener varios bloques [abre, cierra] (aquí mañana y tarde, con pausa para comer).
       Un solo bloque también vale: 6: [9, 14].  Un cliente por hora: slot = duración = 60 min. */
    schedule: { 1: [[9, 14], [16, 18]], 2: [[9, 14], [16, 18]], 3: [[9, 14], [16, 18]], 4: [[9, 14], [16, 18]], 5: [[9, 14], [16, 18]], 6: [[9, 14]] }, slot: 60, lead: 2, tz: "America/Mexico_City"
  },

  abogada: {
    slug: "abogada", accent: "#1F3A5F",
    name: "Lic. Valeria Soto", initials: "VS",
    role: "Abogada corporativa", specialty: "Empresas, contratos y propiedad intelectual",
    company: "Soto & Asociados", city: "Ciudad de México",
    tagline: "Protejo lo que construyes: contratos claros y empresas en orden.",
    phone: "+52 55 0000 0000", whatsapp: "", email: "hola@sotoasociados.mx",
    web: "https://ejemplo.mx", address: "Paseo de la Reforma 000, CDMX", mapQuery: "Paseo de la Reforma, Ciudad de México",
    hours: "Lun–Vie 10:00–18:00",
    social: [
      { k: "linkedin", label: "LinkedIn", handle: "Valeria Soto", url: "https://www.linkedin.com/" },
      { k: "instagram", label: "Instagram", handle: "@sotoasociados", url: "https://www.instagram.com/" },
      { k: "globe", label: "Sitio web", handle: "sotoasociados.mx", url: "https://ejemplo.mx" }
    ],
    business: [["Despacho", "Soto & Asociados"], ["Giro", "Derecho corporativo"], ["Cédula", "0000000"], ["Dirección", "Reforma 000, CDMX"], ["Horario", "Lun–Vie 10–18 h"]],
    stats: [["10+", "años"], ["200+", "empresas"], ["98%", "contratos firmados"]],
    does: "Constituyo empresas, redacto contratos y protejo marcas para emprendedores y dueños de negocio.",
    skills: ["Constitución de empresas", "Contratos", "Marcas y patentes", "Asesoría fiscal"],
    studies: [
      { year: "2016", title: "Maestría en Derecho Corporativo", school: "ITAM" },
      { year: "2013", title: "Licenciatura en Derecho", school: "UNAM" }
    ],
    works: [
      { title: "Constitución y estructura de una startup", type: "Corporativo", year: "2026", result: "Lista en 7 días" },
      { title: "Registro de marca en 3 clases", type: "Propiedad intelectual", year: "2025", result: "Aprobada sin objeciones" },
      { title: "Contratos con proveedores", type: "Contratos", year: "2025", result: "Riesgo legal reducido" }
    ],
    clients: ["Grupo Alba", "Fintech Norte", "Estudio Lumen", "Café Origen"],
    services: [
      { id: "ases", name: "Asesoría inicial", duration: 30, price: "Gratis", icon: "check" },
      { id: "cont", name: "Revisión de contrato", duration: 60, price: "Desde $2,500", icon: "file" },
      { id: "emp", name: "Constituir mi empresa", duration: 60, price: "Cotización", icon: "building" }
    ],
    schedule: { 1: [[10, 14], [15, 18]], 2: [[10, 14], [15, 18]], 3: [[10, 14], [15, 18]], 4: [[10, 14], [15, 18]], 5: [[10, 14], [15, 18]] }, slot: 30, lead: 4, tz: "America/Mexico_City"
  },

  disenador: {
    slug: "disenador", accent: "#3F6B5C",
    name: "Mariana Ruiz", initials: "MR",
    role: "Diseñadora de marca", specialty: "Identidad y sitios web",
    company: "Estudio Ruiz", city: "Monterrey, N.L.",
    tagline: "Marcas simples que se recuerdan y sitios que venden.",
    phone: "+52 81 0000 0000", whatsapp: "", email: "hola@estudioruiz.mx",
    web: "https://ejemplo.mx", address: "Calzada del Valle 000, San Pedro", mapQuery: "San Pedro Garza García",
    hours: "Lun–Vie 9:00–17:00",
    social: [
      { k: "instagram", label: "Instagram", handle: "@estudioruiz", url: "https://www.instagram.com/" },
      { k: "linkedin", label: "LinkedIn", handle: "Mariana Ruiz", url: "https://www.linkedin.com/" },
      { k: "globe", label: "Portafolio", handle: "estudioruiz.mx", url: "https://ejemplo.mx" }
    ],
    business: [["Estudio", "Estudio Ruiz"], ["Giro", "Diseño y branding"], ["Entrega", "3 a 6 semanas"], ["Ubicación", "Monterrey, N.L."], ["Horario", "Lun–Vie 9–17 h"]],
    stats: [["8", "años"], ["60+", "marcas"], ["5.0", "reseñas"]],
    does: "Diseño identidades y sitios web para negocios que quieren verse profesionales desde el primer día.",
    skills: ["Identidad visual", "Sitios web", "Packaging", "Estrategia de marca"],
    studies: [
      { year: "2018", title: "Diplomado en Diseño de Marca", school: "Tec de Monterrey" },
      { year: "2016", title: "Licenciatura en Diseño Gráfico", school: "UANL" }
    ],
    works: [
      { title: "Identidad completa para cafetería", type: "Branding", year: "2026", result: "+40% de clientes nuevos" },
      { title: "Sitio web para despacho", type: "Web", year: "2025", result: "Lanzado en 4 semanas" },
      { title: "Empaque de línea de skincare", type: "Packaging", year: "2025", result: "Agotado en el lanzamiento" }
    ],
    clients: ["Café Origen", "Despacho Lumen", "Casa Piel", "Taller Nómada"],
    services: [
      { id: "brief", name: "Llamada de proyecto", duration: 30, price: "Gratis", icon: "check" },
      { id: "marca", name: "Identidad de marca", duration: 60, price: "Desde $18,000", icon: "sparkle" },
      { id: "web", name: "Sitio web", duration: 60, price: "Desde $25,000", icon: "globe" }
    ],
    schedule: { 1: [[9, 13], [14, 17]], 2: [[9, 13], [14, 17]], 3: [[9, 13], [14, 17]], 4: [[9, 13], [14, 17]], 5: [[9, 13], [14, 17]] }, slot: 30, lead: 4, tz: "America/Mexico_City"
  }
};

/* ============================================================
   AJUSTES DEL SITIO
   baseUrl: la dirección pública final (la que va en el QR de la tarjeta).
            Déjalo vacío mientras pruebas: usa la dirección actual.
   demo:    muestra los perfiles de ejemplo al pie de la presentación.
            Ponlo en false cuando entregues la tarjeta a un cliente.
   default: perfil que abre si la dirección no trae ninguno.
   only:    si lo pones, el sitio solo muestra ese perfil (esta página es del
            Dr. Martin Alexei; los demás perfiles quedan como plantillas).
   cloud:   agenda compartida (Supabase). Llena url y key (la llave PÚBLICA,
            "anon" o "publishable"; nunca la "service_role"). Vacío = la
            cita se guarda solo en el teléfono de quien la pide.
   avisos:  canales de aviso que YA funcionan: [] (ninguno), ["correo"] o
            ["correo", "whatsapp"]. Solo con esos se le ofrece al cliente que
            le avisen de su cita. Déjalo vacío hasta que el envío esté listo
            (ver supabase/LEEME.md); si no, el cliente pediría un aviso que
            nunca llega.
   avisoVersion: versión del aviso de privacidad (privacidad.html). Cámbiala
            cada vez que cambies ese texto: la base guarda cuál aceptó cada cliente.
   ============================================================ */
window.TARJETAS = { baseUrl: "https://martinalexei.pages.dev/", demo: false, default: "martinalexei", only: "martinalexei", cloud: { url: "https://otsigsryldidziqhrwwu.supabase.co", key: "sb_publishable_v4HLDScJ8T5fkrky8er7sw_ETOUYqpn" }, avisos: [], avisoVersion: "2026-12-15" };
