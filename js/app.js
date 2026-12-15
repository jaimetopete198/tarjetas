/* ============================================================
   TARJETA DIGITAL · lógica
   Ruta:  #/<perfil> (Perfil: presentación y currículum)  ·  #/<perfil>/cv (baja al currículum)
          #/<perfil>/cita  ·  #/<perfil>/contacto
          #/<perfil>/cuenta (mi usuario: login rápido de clientes)
          #/<perfil>/panel  (agenda del consultorio, con su cuenta)
   Agenda: con window.TARJETAS.cloud la agenda es compartida (Supabase).
   Sin eso, o si no hay conexión, la cita se guarda en el teléfono de quien
   la pide y se envía por WhatsApp o correo.
   ============================================================ */
(function () {
  "use strict";
  var P = window.PROFILES || {}, CFG = window.TARJETAS || {}, T = window.Tiempo, N = window.Nube, CLOUD = !!(N && N.enabled());
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ic = function (n, c) { return '<svg class="i ' + (c || "") + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };

  /* pestañas flotantes abajo: Perfil (presentación + currículum), Nueva Cita, Contacto */
  var TABS = [["perfil", "Perfil"], ["cita", "Nueva Cita"], ["contacto", "Contacto"]];
  var ALIAS = { inicio: "perfil", cv: "perfil" }; /* direcciones anteriores */
  var p = null, tab = "perfil", cvSel = "mision", stSel = "contacto";
  var B = {}; /* estado de la cita en curso */
  /* avisos por mensaje: solo se ofrecen con agenda compartida y con los canales que el consultorio ya tiene listos
     (window.TARJETAS.avisos = ["correo", "whatsapp"]). avisoVersion = versión del aviso de privacidad que se acepta. */
  var AV = CLOUD ? (CFG.avisos || []) : [], AVISO_V = CFG.avisoVersion || "1";

  /* ---------- utilidades ---------- */
  function store(k, v) { try { if (v === undefined) { var r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function digits(s) { return String(s || "").replace(/[^\d]/g, ""); }
  function telHref(s) { return "tel:" + String(s || "").replace(/[^\d+]/g, ""); }
  function waLink(text) { var n = digits(p.whatsapp); return n ? "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : "") : ""; }
  function baseUrl() { var b = CFG.baseUrl || (location.origin && location.origin !== "null" ? location.origin + location.pathname : location.href.split("#")[0]); return b.replace(/#.*$/, ""); }
  function cardUrl() { return baseUrl() + "#/" + p.slug; }
  function splitName(n) { var t = String(n).trim().split(/\s+/); if (t.length < 2) return [n, ""]; var last = t.pop(); return [t.join(" "), last]; }
  function firstName() { return splitName(p.name)[0].split(" ").pop(); }
  function inits(prof) { if (prof.initials) return prof.initials; var t = prof.name.replace(/^(dr\.?|dra\.?|lic\.?|ing\.?|arq\.?|mtro\.?|mtra\.?)\s+/i, "").split(/\s+/); return ((t[0] || "")[0] || "") + ((t[t.length - 1] || "")[0] || ""); }
  var cap = T.cap;
  function download(name, text, type) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600); }
  var tt;
  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove("on"); }, 2600); }
  function copy(text, msg) {
    function fb() { var t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (e) { } t.remove(); toast(msg || "Copiado"); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast(msg || "Copiado"); }, fb); else fb();
  }
  function share() {
    var data = { title: p.name + " · " + p.role, text: p.tagline, url: cardUrl() };
    if (navigator.share) { navigator.share(data).catch(function (e) { if (!e || e.name !== "AbortError") copy(data.url, "Enlace copiado"); }); } else copy(data.url, "Enlace copiado");
  }

  /* ---------- contacto (.vcf) ---------- */
  function vc(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;"); }
  function saveContact() {
    var nm = splitName(p.name.replace(/^(dr\.?|dra\.?|lic\.?|ing\.?|arq\.?)\s+/i, "")), L = [
      "BEGIN:VCARD", "VERSION:3.0", "N:" + vc(nm[1]) + ";" + vc(nm[0]) + ";;;", "FN:" + vc(p.name), "ORG:" + vc(p.company), "TITLE:" + vc(p.role),
      p.phone ? "TEL;TYPE=CELL,VOICE:" + p.phone : "", p.whatsapp ? "TEL;TYPE=WORK:" + p.whatsapp : "", p.email ? "EMAIL;TYPE=INTERNET,WORK:" + p.email : "",
      p.web ? "URL:" + p.web : "", p.address ? "ADR;TYPE=WORK:;;" + vc(p.address) + ";;;;" : "", p.tagline ? "NOTE:" + vc(p.tagline) : ""
    ];
    (p.social || []).forEach(function (s) { if (s.url) L.push("URL:" + s.url); });
    L.push("END:VCARD");
    download(p.slug + ".vcf", L.filter(Boolean).join("\r\n"), "text/vcard;charset=utf-8");
    toast("Contacto listo para guardar");
  }

  /* ---------- usuario del cliente (login rápido) ---------- */
  var PART = /^(de|del|la|las|los|el|y|e|san|santa|van|von|da|di|do|dos|das|le)$/;
  var ACCT_ERR = { datos: "Revisa tus datos.", limite: "Ese celular ya tiene 5 usuarios aquí. Entra con uno de ellos.", bloqueado: "Demasiados intentos. Prueba de nuevo en 15 minutos.", credenciales: "Usuario o celular incorrectos.", token: "Inténtalo de nuevo.", privacidad: "Acepta el aviso de privacidad para continuar." };
  function plain(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function letters(s) { return plain(s).replace(/[^a-z]/g, ""); }
  /* mismo criterio que la base de datos: primer nombre + 2 primeras letras del apellido (sin "de", "la"…) */
  function parts(nombre, apellido) {
    var n = letters(plain(nombre).trim().split(/\s+/)[0]), t = plain(apellido).trim().split(/\s+/).filter(Boolean);
    while (t.length > 1 && PART.test(t[0])) t.shift();
    return { n: n, l: letters(t.join("")) };
  }
  function userBase(nombre, apellido) { var u = parts(nombre, apellido); return u.n + u.l.slice(0, 2); }
  function fmtCel(c) { var d = digits(c); if (/^521\d{10}$/.test(d)) d = d.slice(3); else if (/^52\d{10}$/.test(d)) d = d.slice(2); return d.length === 10 ? d.replace(/(\d{2})(\d{4})(\d{4})/, "$1 $2 $3") : String(c || ""); }
  /* una cuenta hecha antes del aviso de privacidad no guarda su permiso: con la agenda en la nube se vuelve a pedir
     (el formulario sale con sus datos, solo falta marcar la casilla). Sin nube no cambia nada. */
  function oldAcct() { var a = store("tarjetas:cuenta:" + p.slug); return (CLOUD && a && !a.cloud && !a.priv) ? a : null; }
  function acct() { return oldAcct() ? null : store("tarjetas:cuenta:" + p.slug); }
  function oldForm() { var a = oldAcct(); return a ? { nombre: a.nombre, apellido: a.apellido, celular: a.celular, correo: a.correo } : {}; }
  function saveAcct(a) { store("tarjetas:cuenta:" + p.slug, a); drawAcct(); }
  function drawAcct() {
    var a = acct(), b = $("#acct"); if (!b) return;
    b.classList.toggle("on", !!a); b.setAttribute("aria-label", a ? "Mi usuario: " + a.usuario : "Crear usuario o entrar");
  }
  function acctForm(a, note) { return { name: a.nombre + " " + a.apellido, phone: fmtCel(a.celular), email: a.correo, usuario: a.usuario, note: note || "" }; }
  function acctFrom(r, token) { return { usuario: r.usuario, nombre: r.nombre, apellido: r.apellido, celular: r.celular, correo: r.correo, token: token, cloud: true, nuevo: r.nuevo, priv: !!r.privacidad, avc: !!r.avisos_correo, avw: !!r.avisos_whatsapp, citas: r.citas || [] }; }
  function checkAcct(v) {
    var u = parts(v.nombre, v.apellido);
    if (u.n.length < 2) return "Escribe tu nombre.";
    if (u.l.length < 2) return "Escribe tu apellido.";
    if (digits(v.celular).length < 8) return "Revisa tu celular: mínimo 8 dígitos.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.correo)) return "Revisa tu correo.";
    if (!v.priv) return "Acepta el aviso de privacidad para continuar.";
    return "";
  }
  /* crea el usuario: en la nube si hay agenda compartida; si no, solo en este dispositivo */
  function registerAcct(v) {
    var token = newToken(), loc = { usuario: userBase(v.nombre, v.apellido), nombre: v.nombre, apellido: v.apellido, celular: v.celular, correo: v.correo, token: token, cloud: false, nuevo: true, priv: !!v.priv, avc: !!v.avc, avw: !!v.avw };
    if (!CLOUD || B.offline) return Promise.resolve(loc);
    return N.rpc("cliente_registrar", { p_perfil: p.slug, p_nombre: v.nombre, p_apellido: v.apellido, p_celular: v.celular, p_correo: v.correo, p_token: token,
      p_privacidad: !!v.priv, p_aviso_version: AVISO_V, p_avisos_correo: !!v.avc, p_avisos_whatsapp: !!v.avw }).then(function (r) {
      if (r && r.ok) return acctFrom(r, token);
      if (r && r.error === "perfil") { B.offline = true; return loc; }
      throw new Error(ACCT_ERR[r && r.error] || "No pudimos crear tu usuario. Inténtalo de nuevo.");
    }, function () { B.offline = true; return loc; });
  }
  /* volver a entrar con usuario + celular (otro teléfono u otro navegador) */
  function loginAcct(usuario, celular) {
    if (!CLOUD || B.offline) return Promise.reject(new Error("Para entrar con tu usuario hace falta conexión con la agenda."));
    var token = newToken();
    return N.rpc("cliente_entrar", { p_perfil: p.slug, p_usuario: String(usuario).replace(/\s+/g, "").replace(/^@/, "").toLowerCase(), p_celular: celular, p_token: token }).then(function (r) {
      if (r && r.ok) return acctFrom(r, token);
      throw new Error(ACCT_ERR[r && r.error] || "No pudimos entrar. Inténtalo de nuevo.");
    }, function () { throw new Error("Sin conexión. Inténtalo de nuevo en un momento."); });
  }
  /* guarda la cuenta y hace que su cita la siga (mismo secreto, sin duplicar) */
  function applyAcct(a) {
    var list = a.citas || [], m = mine(); delete a.citas;
    saveAcct(a);
    if (m && m.cloud) {
      var hit = list.filter(function (c) { return c.codigo === m.code; })[0];
      if (hit) { m.token = a.token; m.estado = hit.estado; m.start = Date.parse(hit.inicio); saveMine(m); } else saveMine(null);
    }
    if (!mine() && list.length) {
      var c = list[0], sv = (p.services || []).filter(function (x) { return x.name === c.servicio; })[0];
      saveMine({ code: c.codigo, token: a.token, svcId: sv ? sv.id : null, service: c.servicio, duration: c.duracion, start: Date.parse(c.inicio), name: a.nombre + " " + a.apellido, phone: fmtCel(a.celular), email: a.correo, usuario: a.usuario, note: c.nota || "", cloud: true, estado: c.estado });
    }
    renderBook(); /* la pestaña Cita debe mostrar la cita recuperada */
  }
  /* si el usuario se creó sin conexión, súbelo a la agenda antes de reservar */
  function ensureCloudAcct() {
    var a = acct(); if (!CLOUD || B.offline || !a || a.cloud) return Promise.resolve(a);
    return registerAcct({ nombre: a.nombre, apellido: a.apellido, celular: a.celular, correo: a.correo, priv: a.priv, avc: a.avc, avw: a.avw }).then(function (n) { applyAcct(n); return acct(); }, function () { return a; });
  }
  function doLogout() { var m = mine(); if (m && m.cloud) saveMine(null); saveAcct(null); renderBook(); }

  /* ---------- montar perfil ---------- */
  function mount(slug) {
    p = P[slug]; tab = "perfil"; cvSel = "mision"; stSel = "contacto"; B = { step: 1 };
    document.documentElement.style.setProperty("--ac", p.accent || "#82786D");
    document.title = p.name + " · " + p.role;
    var ini = inits(p);
    $("#logo").innerHTML = p.logo ? '<img src="' + esc(p.logo) + '" alt="' + esc(p.company || p.name) + '">' : '<span class="wm">' + esc(p.company || p.name) + "</span>";
    $("#favicon").href = p.favicon || ("data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="' + (p.accent || "#82786D") + '"/><text x="16" y="21" font-family="Inter,Arial" font-weight="700" font-size="13" text-anchor="middle" fill="#fff">' + esc(ini) + "</text></svg>"));
    $("#tabs").innerHTML = TABS.map(function (t) { return '<button type="button" role="tab" data-tab="' + t[0] + '" data-t="' + esc(t[1]) + '" aria-selected="false">' + esc(t[1]) + "</button>"; }).join("");
    drawAcct();
    $("#p-perfil").innerHTML = '<div class="pf-hero">' + inicioHTML() + '</div><div class="pf-hs" id="pfHs"></div><div class="pf-cv" id="pfCv"></div>';
    renderCV(); hsRender(); renderBook(); renderContact(); renderCuenta();
  }

  /* ---------- 1 · presentación ---------- */
  function inicioHTML() {
    var nm = splitName(p.name), st = p.stats || [];
    var acts = '<button class="btn main" type="button" data-go="cita">Agendar cita ' + ic("arrow") + "</button>" +
      (p.phone ? '<a class="ico" href="' + telHref(p.phone) + '" aria-label="Llamar" title="Llamar">' + ic("phone") + "</a>" : "") +
      (waLink() ? '<a class="ico" href="' + waLink("Hola " + firstName() + ", vi tu tarjeta.") + '" target="_blank" rel="noopener" aria-label="WhatsApp" title="WhatsApp">' + ic("whatsapp") + "</a>" : "") +
      (p.email ? '<a class="ico" href="mailto:' + esc(p.email) + '" aria-label="Correo" title="Correo">' + ic("mail") + "</a>" : "") +
      '<button class="ico" type="button" data-act="save" aria-label="Guardar contacto" title="Guardar contacto">' + ic("userplus") + "</button>" +
      '<button class="ico" type="button" data-act="share" aria-label="Compartir" title="Compartir">' + ic("share") + "</button>";
    var chips = st.slice(0, 3).map(function (s, i) { return '<div class="chip c' + (i + 1) + '" data-z="' + [22, 12, 30][i] + '"><b>' + esc(s[0]) + "</b><span>" + esc(s[1]) + "</span></div>"; }).join("");
    var demo = (CFG.demo && Object.keys(P).length > 1) ? '<div class="demo rv" style="--d:5"><span class="mono">Ejemplos</span>' + Object.keys(P).map(function (k) { return '<a href="#/' + k + '" class="' + (k === p.slug ? "on" : "") + '">' + esc(P[k].role) + "</a>"; }).join("") + "</div>" : "";
    return '<div class="hero"><div class="hero-txt">' +
      '<h1 class="giant rv" style="--d:1"><span>' + esc(nm[0]) + "</span>" + (nm[1] ? '<span class="l2">' + esc(nm[1]) + "</span>" : "") + "</h1>" +
      '<p class="lead rv" style="--d:2">' + esc(p.tagline).replace(/\.\s+/g, ". <br>") + "</p>" + /* cada frase en su renglón */
      '<div class="acts rv" style="--d:3">' + acts + "</div></div>" +
      '<div class="vis rv" style="--d:2" id="vis"><div class="halo"></div><div class="disc" data-z="10"></div>' +
      '<div class="avatar" data-z="5">' + (p.photo ? '<img src="' + esc(p.photo) + '" alt="' + esc(p.name) + '">' : "<b>" + esc(inits(p)) + "</b>") + "</div>" +
      (p.company ? '<div class="tagco" data-z="16">' + esc(p.company) + "</div>" : "") + chips + "</div></div>" + demo;
  }

  /* ---------- 2 · currículum ---------- */
  /* Los títulos son los del diseño publicado (letra gruesa en gris y el elegido en negro, con su numerito):
     Misión y Visión · Trabajos · Formación · Clientes. Una sección sin datos no se muestra.
     Si el perfil no trae "about" ni "reviews" (los de ejemplo), la primera se llama "Qué hago" y la última "Empresas", y se ven como lista. */
  function cvList() {
    var L = [], rv = (p.reviews || []).length > 0;
    if (p.about || p.does || (p.skills || []).length) L.push(["mision", p.about ? "Misión y Visión" : "Qué hago"]);
    if ((p.works || []).length) L.push(["trabajos", "Trabajos"]);
    if ((p.studies || []).length) L.push(["formacion", "Formación"]);
    if (rv || (p.clients || []).length) L.push(["clientes", rv ? "Clientes" : "Empresas"]);
    return L;
  }
  function renderCV() {
    var L = cvList(), box = $("#pfCv"), more = $(".pf-hero .more");
    csStop();
    if (more) more.hidden = !L.length;
    box.hidden = !L.length;
    if (!L.length) { box.innerHTML = ""; return; }
    if (!L.some(function (c) { return c[0] === cvSel; })) cvSel = L[0][0];
    var idx = L.map(function (c, i) { return '<li><button type="button" role="tab" data-cv="' + c[0] + '" aria-selected="' + (c[0] === cvSel) + '">' + c[1] + "</button></li>"; }).join("");
    box.innerHTML = '<div class="cv"><div class="rv" style="--d:0"><ul class="idx" id="cvIdx" role="tablist" aria-label="Currículum">' + idx + '</ul></div><div class="cv-body" id="cvBody"></div></div>';
    cvShow();
  }
  function cvShow() { var b = $("#cvBody"); csStop(); if (!b) return; b.innerHTML = cvBody(); csInit(); }
  /* teléfono: los títulos se deslizan de lado y el elegido queda centrado a la vista */
  function cvTabs() {
    var ul = $("#cvIdx"), b = ul && ul.querySelector('[aria-selected="true"]');
    if (b && ul.scrollWidth > ul.clientWidth + 1) ul.scrollTo({ left: b.offsetLeft - (ul.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
  }
  function cvBody() {
    var n = 0, d = function () { return ' style="--i:' + n++ + '"'; }; /* --i: orden de entrada, cada renglón aparece un poco después del anterior */
    if (cvSel === "mision") return mvHTML(d);
    if (cvSel === "trabajos") return wkHTML(d);
    if (cvSel === "formacion") return fmHTML();
    return qtHTML(d);
  }

  /* Misión y Visión: dos párrafos. El primero, quién soy y qué me apasiona; el segundo, la misión y la visión
     ("Mi misión" y "Mi visión", o "Misión:" y "Visión:", salen en negritas). Sin "about" se ve lo de antes: lo que hago y sus etiquetas. */
  function mvHTML(d) {
    var A = [].concat(p.about || []).filter(Boolean);
    if (A.length) return '<div class="mv">' + A.map(function (t, i) {
      return i ? '<p class="mv2"' + d() + ">" + esc(t).replace(/(^|\s)(Misión|Visión):/g, "$1<b>$2:</b>").replace(/(^|\.\s)(Mi misión|Mi visión)(?= es )/g, "$1<b>$2</b>") + "</p>" : '<p class="big"' + d() + ">" + esc(t) + "</p>";
    }).join("") + "</div>";
    return (p.does ? '<p class="big"' + d() + ">" + esc(p.does) + "</p>" : "") +
      ((p.skills || []).length ? '<div class="tags"' + d() + ">" + p.skills.map(function (s) { return "<span>" + esc(s) + "</span>"; }).join("") + "</div>" : "");
  }

  /* Trabajos: fotos verticales que flotan y giran; abajo, el título y los datos del trabajo. Un trabajo sin "img" no entra al carrusel;
     si ninguno trae foto se ve la lista de siempre. */
  function wkList() { return (p.works || []).filter(function (w) { return w.img; }); }
  function wkHTML(d) {
    var L = wkList(), ring;
    if (!L.length) return '<div class="rows">' + (p.works || []).map(function (w) { return '<div class="row work"' + d() + "><div><b>" + esc(w.title) + "</b><small>" + esc([w.type, w.year].filter(Boolean).join(" · ")) + '</small></div><span class="res">' + esc(w.result) + "</span></div>"; }).join("") + "</div>";
    ring = L.slice(); while (ring.length < 5) ring = ring.concat(L); /* para que dé la vuelta siempre hay al menos 5 */
    return '<div class="wk"><div class="wk-stage" tabindex="0" aria-label="Trabajos. Con las flechas del teclado cambian.">' +
      ring.map(function (w) { return '<figure class="wk-it"><img src="' + esc(w.img) + '" alt="' + esc(w.title) + '" draggable="false"></figure>'; }).join("") + "</div>" +
      '<div class="wk-cap"><button class="wk-nav" type="button" data-wk="-1" aria-label="Trabajo anterior">' + ic("back") + '</button><div class="wk-txt" id="wkTxt" aria-live="polite"></div>' +
      '<button class="wk-nav" type="button" data-wk="1" aria-label="Trabajo siguiente">' + ic("arrow") + "</button></div></div>";
  }

  /* Formación: línea de tiempo. Cada estudio queda en su año (separados según los años, sin que se amontonen). */
  function fmList() {
    var S = (p.studies || []).map(function (s, i) { return { s: s, y: parseInt(s.year, 10), i: i }; }), ok = S.every(function (x) { return isFinite(x.y); }), n, lo, hi;
    if (ok) S.sort(function (a, b) { return a.y - b.y || a.i - b.i; });
    n = S.length; lo = n ? S[0].y : 0; hi = n ? S[n - 1].y : 0;
    return S.map(function (x, i) {
      var eq = n > 1 ? i / (n - 1) : 0, pr = ok && hi > lo ? (x.y - lo) / (hi - lo) : eq;
      return { s: x.s, x: Math.round((.55 * pr + .45 * eq) * 1000) / 10 };
    });
  }
  function fmMain(s) {
    return (s.kind ? '<span class="mono fm-kind">' + esc(s.kind) + "</span>" : "") + '<span class="fm-year">' + esc(s.year) + '</span><b class="fm-title">' + esc(s.title) + '</b><span class="fm-school">' + esc(s.school) + "</span>";
  }
  function fmHTML() {
    return '<div class="fm" tabindex="0" role="group" aria-label="Formación. Con las flechas del teclado cambia el estudio.">' +
      '<div class="fm-main" aria-live="polite"></div>' +
      '<div class="fm-line" role="tablist" aria-label="Años"><span class="fm-track"><span class="fm-fill"></span></span>' +
      fmList().map(function (f, i) { return '<button type="button" class="fm-dot" role="tab" data-fm="' + i + '" data-x="' + f.x + '" style="--x:' + f.x + '%" aria-selected="false">' + esc(f.s.year) + "</button>"; }).join("") + "</div></div>";
  }

  /* Clientes: frases de pacientes, una a la vez y en grande. Lo que va entre asteriscos sale resaltado.
     Sin "reviews" se ve la lista de empresas de antes. */
  function qtHTML(d) {
    var R = p.reviews || [];
    if (!R.length) return '<span class="mono cap"' + d() + '>He trabajado con</span><div class="cos">' + (p.clients || []).map(function (c) { return "<span" + d() + ">" + esc(c) + "</span>"; }).join("") + "</div>";
    return '<div class="qt" tabindex="0" role="group" aria-roledescription="carrusel" aria-label="Clientes. Con las flechas del teclado cambia la frase.">' +
      '<div class="qt-stage">' + R.map(function (r) {
        return '<blockquote class="qt-it"><p>' + esc(r.q).replace(/\*([^*]+)\*/g, "<em>$1</em>") + "</p><footer><b>" + esc(r.name) + "</b>" + (r.tag ? "<span>" + esc(r.tag) + "</span>" : "") + "</footer></blockquote>";
      }).join("") + "</div>" +
      (R.length > 1 ? '<div class="qt-dots">' + R.map(function (r, i) { return '<button type="button" data-qt="' + i + '" aria-label="Frase ' + (i + 1) + '" aria-current="false"></button>'; }).join("") + "</div>" : "") + "</div>";
  }

  /* ---------- motor de las tres secciones con movimiento ---------- */
  /* Cada pieza lleva data-o = su lugar respecto a la elegida (0 = en medio, -1 a la izquierda, 1 a la derecha); el resto lo hace el CSS con
     transiciones. Trabajos y Clientes dan la vuelta solos (se detienen con el puntero encima, con el foco, fuera de pantalla o si se pidió menos
     movimiento); Formación no. Se maneja con flechas del teclado, deslizando, tocando una foto de los lados, o con botones y puntos. */
  var CS = null;
  function csStop() { var S = CS; if (!S) return; clearTimeout(S.timer); if (S.io) S.io.disconnect(); CS = null; }
  function csSwap(el) { el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); }
  function csInit() {
    var k = { trabajos: "wk", formacion: "fm", clientes: "qt" }[cvSel], root = k && $("#cvBody ." + k), S, fx, x0 = null, y0 = 0, id = -1, moved = false, down = null;
    if (!root) return;
    fx = k === "wk" ? $(".wk-stage", root) : root;
    S = CS = { k: k, root: root, i: 0, loop: k !== "fm", auto: k === "wk" ? 4800 : k === "qt" ? 7500 : 0, timer: 0, hover: false, focus: false, vis: !window.IntersectionObserver, io: null };
    if (k === "wk") { S.items = $$(".wk-it", root); S.list = wkList(); S.n = S.list.length; S.txt = $("#wkTxt", root); }
    else if (k === "fm") { S.items = $$(".fm-dot", root); S.n = S.items.length; S.studies = fmList().map(function (f) { return f.s; }); S.main = $(".fm-main", root); S.pos = S.items.map(function (b) { return parseFloat(b.dataset.x) || 0; }); }
    else { S.items = $$(".qt-it", root); S.n = S.items.length; S.dots = $$(".qt-dots button", root); }
    S.R = S.items.length;
    csPaint(true);
    /* deslizar con el dedo o el mouse, o tocar una foto de los lados */
    root.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse" && e.button !== 0) return; x0 = e.clientX; y0 = e.clientY; id = e.pointerId; moved = false; down = e.target.closest(".wk-it"); });
    root.addEventListener("pointermove", function (e) { if (x0 !== null && e.pointerId === id && Math.abs(e.clientX - x0) > 7) moved = true; });
    function end(e) {
      if (x0 === null || e.pointerId !== id) return;
      var dx = e.clientX - x0, dy = e.clientY - y0, el = down; x0 = null; down = null;
      if (e.type !== "pointerup") return;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) csGo(dx < 0 ? 1 : -1);
      else if (!moved && el && k === "wk" && +el.dataset.o) csGo(+el.dataset.o);
    }
    root.addEventListener("pointerup", end); root.addEventListener("pointercancel", end);
    root.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { S.hover = true; csAuto(); } });
    root.addEventListener("pointerleave", function () { S.hover = false; csAuto(); });
    fx.addEventListener("focus", function () { S.focus = fx.matches(":focus-visible"); csAuto(); }); /* solo el foco del teclado detiene el giro, no un clic */
    fx.addEventListener("blur", function () { S.focus = false; csAuto(); });
    fx.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") { e.preventDefault(); csGo(-1); } else if (e.key === "ArrowRight") { e.preventDefault(); csGo(1); } });
    if (window.IntersectionObserver) {
      S.io = new IntersectionObserver(function (en) { var v = en[0].isIntersecting; if (v !== S.vis) { S.vis = v; csAuto(); } }, { threshold: .3 });
      S.io.observe(root);
    }
  }
  function csPaint(first) {
    var S = CS; if (!S) return;
    if (S.k === "wk") {
      S.items.forEach(function (el, c) { var o = c - S.i; o -= S.R * Math.round(o / S.R); el.dataset.o = o; el.setAttribute("aria-hidden", o ? "true" : "false"); });
      var w = S.list[S.i % S.n];
      S.txt.innerHTML = "<b>" + esc(w.title) + "</b><small>" + esc([w.type, w.year, w.result].filter(Boolean).join(" · ")) + "</small>";
      if (!first) csSwap(S.txt);
    } else if (S.k === "fm") {
      S.main.innerHTML = fmMain(S.studies[S.i]); if (!first) csSwap(S.main);
      S.items.forEach(function (b, j) { b.setAttribute("aria-selected", j === S.i); b.classList.toggle("past", j < S.i); });
      S.root.style.setProperty("--p", S.pos[S.i] + "%");
    } else {
      S.items.forEach(function (el, c) { el.dataset.o = c - S.i; el.setAttribute("aria-hidden", c === S.i ? "false" : "true"); });
      S.dots.forEach(function (b, j) { b.setAttribute("aria-current", j === S.i); });
    }
  }
  function csSet(i) {
    var S = CS; if (!S) return;
    i = S.loop ? ((i % S.R) + S.R) % S.R : Math.max(0, Math.min(S.R - 1, i));
    if (i !== S.i) { S.i = i; csPaint(); }
    csAuto();
  }
  function csGo(d) { if (CS) csSet(CS.i + d); }
  function csAuto() {
    var S = CS; if (!S) return;
    clearTimeout(S.timer);
    if (S.auto && S.n > 1 && S.vis && !S.hover && !S.focus && !document.hidden && !REDUCE) S.timer = setTimeout(function () { csGo(1); }, S.auto);
  }

  /* ---------- 1b · historias: carrusel giratorio de pantallas de celular ---------- */
  /* Cada historia es una pantalla vertical 9:16, como las que se suben a Instagram. Se ven 4 de frente y 1 a cada lado,
     más lejos, más chica y difuminada. Gira sola y también con el dedo, el mouse, las flechas o el teclado.
     Sin "src" la pantalla es de muestra. Con "src": foto (.jpg .png .webp) o video (.mp4 .webm .mov). */
  var HS = null, REDUCE = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  /* Cómo se ve cada tarjeta según su distancia d al centro (0 = en medio). Las distancias intermedias se interpolan, por eso gira suave.
     [d, x en pasos (ancho + espacio), z (profundidad px), giro (grados), tamaño, difuminado (px), opacidad] */
  var HS_KEYS = {
    4: [[0, 0, 12, 0, 1, 0, 1], [.5, .5, 0, 3, 1, 0, 1], [1.5, 1.49, -30, 9, .975, 0, 1], [2.5, 2.34, -170, 26, .82, 4.5, .66], [3.5, 3.05, -330, 42, .68, 10, 0]],
    2: [[0, 0, 12, 0, 1, 0, 1], [.5, .5, 0, 4, 1, 0, 1], [1.5, 1.42, -160, 26, .82, 4, .68], [2.5, 2.1, -320, 42, .68, 10, 0]],
    m: [[0, 0, 12, 0, 1, 0, 1], [.5, .5, 0, 4, 1, 0, 1], [1.5, 1.16, -150, 24, .84, 3.5, .7], [2.5, 1.8, -300, 40, .7, 9, 0]]
  };
  function hsProf(K, d) {
    var i = 0; while (i < K.length - 2 && d > K[i + 1][0]) i++;
    var a = K[i], b = K[i + 1], u = Math.max(0, Math.min(1, (d - a[0]) / (b[0] - a[0]))), o = [], j;
    for (j = 0; j < 7; j++) o[j] = a[j] + (b[j] - a[j]) * u;
    return o;
  }
  function hsCard(s, i, n, j) {
    var vid = s.src && /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(s.src), inner;
    if (s.src) inner = vid
      ? '<video class="hs-media" src="' + esc(s.src) + '"' + (s.poster ? ' poster="' + esc(s.poster) + '"' : "") + ' muted loop playsinline preload="metadata" tabindex="-1"></video>'
      : '<img class="hs-media" src="' + esc(s.src) + '" alt="' + esc(s.title || "") + '" loading="lazy" draggable="false">';
    else inner = '<div class="hs-ph hs-t' + (((s.tone != null ? s.tone : j) % 8 + 8) % 8) + '"></div>';
    return '<article class="hs-card" style="visibility:hidden" role="group" aria-roledescription="historia" aria-label="' + esc((s.title || "Historia") + " (" + (i + 1) + " de " + n + ")") + '"><div class="hs-screen">' + inner + "</div></article>";
  }
  function hsRender() {
    var box = $("#pfHs"), list = (p.stories || []).filter(Boolean), ring;
    hsStop();
    box.hidden = !list.length;
    if (!list.length) { box.innerHTML = ""; return; }
    ring = list.slice(); while (ring.length < 8) ring = ring.concat(list); /* para que dé la vuelta siempre hay al menos 8 */
    box.innerHTML = '<div class="hs" role="region" aria-roledescription="carrusel" aria-label="Historias">' +
      '<div class="hs-stage" id="hsStage" tabindex="0" aria-label="Historias. Con las flechas del teclado giran.">' + ring.map(function (s, i) { return hsCard(s, i, ring.length, i % list.length); }).join("") + "</div>" +
      '<div class="hs-ctl"><button class="hs-nav" type="button" data-hs="-1" aria-label="Historia anterior">' + ic("back") + '</button><button class="hs-nav" type="button" data-hs="1" aria-label="Historia siguiente">' + ic("arrow") + "</button></div></div>";
    HS = { box: box, stage: $("#hsStage"), cards: $$(".hs-card", box), n: ring.length, t: 0, target: 0, F: 0, W: 0, H: 0, pitch: 0, mode: "d", spread: (REDUCE || !window.IntersectionObserver) ? 1 : 0, last: 0, raf: 0, timer: 0, vis: false, hover: false, focus: false, drag: null, io: null };
    hsBind();
    hsLayout();
  }
  function hsStop() { var S = HS; if (!S) return; clearTimeout(S.timer); cancelAnimationFrame(S.raf); if (S.io) S.io.disconnect(); HS = null; }
  /* tamaño y cuántas van de frente según el ancho disponible: 4 en pantalla grande, 2 en tableta y teléfono */
  function hsLayout() {
    var S = HS; if (!S) return;
    var cw = S.stage.clientWidth; if (!cw) return; /* panel oculto: se mide al mostrarlo */
    var phone = cw < 520, F = cw >= 900 ? 4 : 2, W;
    if (F === 4) W = Math.min(226, cw / 6.65);
    else if (!phone) W = Math.min(226, cw / 4.45);
    else W = Math.min(196, (cw - 40) / 2.26);
    W = Math.round(W);
    S.mode = phone ? "m" : "d"; S.W = W; S.H = Math.round(W * 16 / 9); S.pitch = W * 1.22;
    S.stage.style.setProperty("--hw", W + "px"); S.stage.style.setProperty("--hh", S.H + "px");
    S.stage.style.height = (S.H + Math.round(W * .36)) + "px";
    if (S.F !== F) { S.F = F; S.t = S.target = (F - 1) / 2; }
    hsPaint();
  }
  /* una pasada: pone cada tarjeta donde le toca según su distancia al centro (t puede ser fracción mientras gira) */
  function hsPaint() {
    var S = HS; if (!S || !S.W) return;
    var K = S.mode === "m" ? HS_KEYS.m : HS_KEYS[S.F], e = 1 - Math.pow(1 - S.spread, 3);
    S.cards.forEach(function (el, c) {
      var r = c - S.t; r -= S.n * Math.round(r / S.n);
      var d = Math.abs(r), sg = r < 0 ? -1 : 1, k = hsProf(K, d), op = k[6] * e;
      if (op < .012) { el.style.visibility = "hidden"; return; }
      el.style.visibility = "visible";
      el.style.opacity = op.toFixed(3);
      el.style.transform = "translate3d(" + (sg * k[1] * S.pitch * e).toFixed(1) + "px,0," + k[2].toFixed(1) + "px) rotateY(" + (-sg * k[3]).toFixed(2) + "deg) scale(" + k[4].toFixed(3) + ")";
      el.style.filter = k[5] > .1 ? "blur(" + k[5].toFixed(2) + "px)" : "none";
      el.style.zIndex = String(100 - Math.round(d * 10));
    });
  }
  function hsKick() { var S = HS; if (S && !S.raf) S.raf = requestAnimationFrame(hsTick); }
  function hsTick(now) {
    var S = HS; if (!S) return; S.raf = 0;
    var dt = S.last ? Math.min(64, now - S.last) : 16, df;
    S.last = now;
    if (S.spread < 1 && S.vis) S.spread = Math.min(1, S.spread + dt / 1100); /* al aparecer, las pantallas salen del centro y se abren */
    if (!S.drag) { df = S.target - S.t; if (Math.abs(df) < .0005) S.t = S.target; else S.t += df * (1 - Math.exp(-dt / 170)); }
    hsPaint();
    if (S.drag || S.t !== S.target || (S.spread < 1 && S.vis)) { S.raf = requestAnimationFrame(hsTick); return; }
    S.last = 0;
    if (S.t < 0 || S.t >= S.n) { var k = Math.floor(S.t / S.n) * S.n; S.t -= k; S.target -= k; hsPaint(); } /* la vuelta nunca crece sin fin */
    hsAuto(); hsMedia();
  }
  function hsGo(d) { var S = HS; if (!S) return; S.target += d; if (REDUCE) { S.t = S.target; hsPaint(); } hsKick(); hsAuto(); }
  /* gira solo cada 3.6 s, salvo si se está tocando, está fuera de pantalla o se pidió menos movimiento */
  function hsAuto() {
    var S = HS; if (!S) return;
    clearTimeout(S.timer);
    if (S.vis && !S.hover && !S.focus && !S.drag && !document.hidden && !REDUCE) S.timer = setTimeout(function () { hsGo(1); }, 3600);
  }
  /* los videos solo suenan a movimiento en las de frente y mientras la sección se ve */
  function hsMedia() {
    var S = HS; if (!S) return;
    S.cards.forEach(function (el, c) {
      var v = el.querySelector("video"); if (!v) return;
      var r = c - S.t; r -= S.n * Math.round(r / S.n);
      if (S.vis && !document.hidden && Math.abs(r) < S.F / 2 + .01) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause();
    });
  }
  function hsBind() {
    var S = HS, st = S.stage, d = null;
    S.box.addEventListener("click", function (e) { var b = e.target.closest("[data-hs]"); if (b) hsGo(+b.dataset.hs); });
    st.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      d = S.drag = { id: e.pointerId, x0: e.clientX, t0: S.t, moved: false, card: e.target.closest(".hs-card"), s: [[e.timeStamp, e.clientX]] };
    });
    st.addEventListener("pointermove", function (e) {
      if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.x0;
      if (!d.moved && Math.abs(dx) > 7) { d.moved = true; st.classList.add("drag"); try { st.setPointerCapture(d.id); } catch (x) { /* nada */ } }
      if (d.moved) { S.t = d.t0 - dx / S.pitch; d.s.push([e.timeStamp, e.clientX]); if (d.s.length > 6) d.s.shift(); hsKick(); }
    });
    function end(e) {
      if (!d || e.pointerId !== d.id) return;
      var w = d, base = S.F % 2 ? 0 : .5, a, b, v, r;
      d = S.drag = null; st.classList.remove("drag");
      if (w.moved) { /* soltó arrastrando: se queda en la más cercana, con un poco de impulso */
        a = w.s[0]; b = w.s[w.s.length - 1]; v = (b[1] - a[1]) / Math.max(30, b[0] - a[0]);
        S.target = Math.round(S.t - Math.max(-1.6, Math.min(1.6, v * 150 / S.pitch)) - base) + base;
      } else if (w.card && e.type === "pointerup") { /* un toque en una de los lados la trae al frente */
        r = S.cards.indexOf(w.card) - S.t; r -= S.n * Math.round(r / S.n);
        if (r < -S.F / 2) S.target = Math.round(S.target - base) + base - 1; else if (r > S.F / 2) S.target = Math.round(S.target - base) + base + 1;
      }
      hsKick(); hsAuto(); hsMedia();
    }
    st.addEventListener("pointerup", end); st.addEventListener("pointercancel", end);
    st.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { S.hover = true; hsAuto(); } });
    st.addEventListener("pointerleave", function () {
      S.hover = false;
      if (d && !d.moved) d = S.drag = null; /* apretó adentro y soltó afuera sin arrastrar: no se queda "agarrada" */
      hsAuto();
    });
    st.addEventListener("focus", function () { S.focus = st.matches(":focus-visible"); hsAuto(); }); /* solo el foco del teclado detiene el giro, no un clic */
    st.addEventListener("blur", function () { S.focus = false; hsAuto(); });
    st.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") { e.preventDefault(); hsGo(-1); } else if (e.key === "ArrowRight") { e.preventDefault(); hsGo(1); } });
    if (window.IntersectionObserver) {
      S.io = new IntersectionObserver(function (en) {
        var v = en[0].isIntersecting; if (v === S.vis) return;
        S.vis = v; if (v) { hsLayout(); hsKick(); }
        hsAuto(); hsMedia();
      }, { threshold: .2 });
      S.io.observe(S.box);
    } else S.vis = true;
  }
  document.addEventListener("visibilitychange", function () { hsAuto(); hsMedia(); csAuto(); });

  /* ---------- 3 · cita en 4 pasos ---------- */
  var STEPS = ["Servicio", "Día y hora", "Tus datos", "Confirmar"];
  var ESTADO = { pendiente: "Por confirmar", confirmada: "Confirmada", cancelada: "Cancelada" };
  function tz() { return p.tz || "America/Mexico_City"; }
  function svc() { return (p.services || []).filter(function (s) { return s.id === B.svc; })[0]; }
  function mine() { return store("tarjetas:cita:" + p.slug); }
  function saveMine(b) { store("tarjetas:cita:" + p.slug, b); }
  function rand(n) { var a = new Uint8Array(n); (window.crypto || window.msCrypto).getRandomValues(a); return a; }
  function newToken() { return Array.prototype.map.call(rand(16), function (x) { return x.toString(16).padStart(2, "0"); }).join(""); }
  function newCode() { var A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = rand(4), c = ""; for (var i = 0; i < 4; i++) c += A[r[i] % A.length]; return inits(p).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 2).padEnd(2, "X") + "-" + c; }
  function city() { return String(p.city || "").split(",")[0]; }

  /* días y horarios, todo en la zona del consultorio */
  function dayObj(i) { var t = T.parts(Date.now(), tz()), a = T.addDays(t.y, t.m, t.d, i); return { y: a.y, m: a.m, d: a.d, wd: a.wd, k: T.key(a.y, a.m, a.d) }; }
  /* un día puede tener varios bloques de atención [abre, cierra]: mañana y tarde con pausa para comer */
  function blocksOf(wd) { var r = (p.schedule || {})[wd]; return !r ? [] : (Array.isArray(r[0]) ? r : [r]); }
  function slotCtx() { var m = mine(); return { step: p.slot || 30, min: Date.now() + (p.lead || 2) * 3600e3, own: (B.editing && m) ? m.code : null, busy: B.busy || [] }; }
  function slotsIn(day, dur, r, c) {
    var out = [];
    for (var t = r[0] * 60; t + dur <= r[1] * 60; t += c.step) {
      var s = T.zoned(day.y, day.m, day.d, Math.floor(t / 60), t % 60, tz()), e = s + dur * 60000;
      if (s < c.min) continue;
      if (c.busy.some(function (b) { return b.s < e && b.e > s && (!c.own || b.code !== c.own); })) continue;
      out.push(s);
    }
    return out;
  }
  function slotsFor(day, dur, c) { c = c || slotCtx(); return blocksOf(day.wd).reduce(function (a, r) { return a.concat(slotsIn(day, dur, r, c)); }, []); }
  function availDays(dur) { var out = [], c = slotCtx(); for (var i = 0; i < (p.ahead || 28) && out.length < 60; i++) { var d = dayObj(i); if (slotsFor(d, dur, c).length) out.push(d); } return out; }
  function dayFromKey(k) { var q = k.split("-"), a = T.addDays(+q[0], +q[1], +q[2], 0); return { y: a.y, m: a.m, d: a.d, wd: a.wd, k: k }; }
  function monthOf(d) { return cap(T.dayText(d.y, d.m, d.d, { month: "long", year: "numeric" })); }
  /* mes arriba y, en chico, la zona horaria */
  function monthHTML(m) { return "<b>" + esc(m) + "</b>" + (city() ? "<small>Hora de " + esc(city()) + "</small>" : ""); }
  function timesHTML(day, dur) {
    return '<div class="times" id="times">' + slotsFor(day, dur).map(function (ms) { return '<button type="button" class="time" data-act="time" data-v="' + ms + '" aria-pressed="' + (B.when === ms) + '">' + T.hhmm(ms, tz()) + "</button>"; }).join("") + "</div>";
  }
  /* reparte las horas en filas parejas y centradas: 7 horas van en una fila; en un teléfono, 4 y 3 */
  function timesFit() {
    var bx = $("#times"), W = bx ? bx.parentElement.clientWidth : 0, n = bx ? bx.children.length : 0; if (!W || !n) return;
    var G = 8, per = Math.max(1, Math.floor((W + G) / (62 + G))), rows = Math.ceil(n / per), cols = Math.ceil(n / rows), w = Math.min(124, Math.floor((W - (cols - 1) * G) / cols));
    bx.style.setProperty("--tw", w + "px"); bx.style.maxWidth = (cols * w + (cols - 1) * G) + "px";
  }

  /* carrusel de días: el día elegido va siempre al centro; flechas, deslizar, rueda del ratón y teclado */
  function dTiles() { return $$("#dtrack .day:not(.ghost)"); } /* los días que sí se pueden elegir */
  function dAll() { return $$("#dtrack > .day"); } /* con los de relleno de los extremos */
  function dIdx() { var i = dTiles().findIndex(function (b) { return b.getAttribute("aria-pressed") === "true"; }); return i < 0 ? 0 : i; }
  function dX() { /* dónde debe quedar la pista para que el día elegido esté justo al centro */
    var v = $("#dview"), s = dTiles()[dIdx()]; return (v && s) ? Math.round(v.clientWidth / 2 - (s.offsetLeft + s.offsetWidth / 2)) : 0;
  }
  function dCenter() { var v = $("#dview"), t = $("#dtrack"); if (v && t && v.clientWidth) { if (v.scrollLeft) v.scrollLeft = 0; t.style.transform = "translateX(" + dX() + "px)"; } }
  function dPaint() { /* cada día según su distancia al elegido, las flechas y el mes */
    var tl = dTiles(), i = dIdx(), pv = $("[data-act=dprev]"), nx = $("[data-act=dnext]"), mo = $("#month"), all = dAll(), c = all.indexOf(tl[i]);
    all.forEach(function (b, j) { b.style.setProperty("--k", Math.abs(j - c)); });
    tl.forEach(function (b, j) { b.tabIndex = j === i ? 0 : -1; });
    if (pv) pv.disabled = i <= 0;
    if (nx) nx.disabled = i >= tl.length - 1;
    if (mo && tl[i]) mo.innerHTML = monthHTML(tl[i].dataset.m);
  }
  function carGo(k) {
    var tl = dTiles(), i = tl.findIndex(function (b) { return b.dataset.v === k; }); if (i < 0) return;
    B.dayKey = k; if (B.when && T.dayKey(B.when, tz()) !== k) B.when = null;
    tl.forEach(function (b, j) { b.setAttribute("aria-pressed", j === i); });
    dPaint(); dCenter();
    var tb = $("#tbox"), nx = $("[data-act=next]");
    if (tb) { tb.innerHTML = timesHTML(dayFromKey(k), svc().duration); timesFit(); tb.classList.remove("swap"); void tb.offsetWidth; tb.classList.add("swap"); }
    if (nx) nx.disabled = !B.when;
  }
  function carStep(d) { var tl = dTiles(), i = dIdx(), j = Math.max(0, Math.min(tl.length - 1, i + d)); if (j !== i) carGo(tl[j].dataset.v); else dCenter(); }
  function carInit() {
    var v = $("#dview"), t = $("#dtrack"); if (!v || !t || !v.clientWidth) return;
    t.style.transition = "none"; dCenter(); void t.offsetWidth; t.style.transition = ""; /* al dibujar no se anima */
    dPaint(); timesFit();
    if (!v.dataset.b) { v.dataset.b = "1"; carBind(v); }
  }
  function carBind(v) {
    var st = null, until = 0, wAcc = 0, wLock = 0;
    v.addEventListener("scroll", function () { if (v.scrollLeft) v.scrollLeft = 0; }, { passive: true }); /* enfocar un día oculto no debe descentrar el carrusel */
    v.addEventListener("pointerdown", function (e) { if (e.button > 0) return; st = { id: e.pointerId, x: e.clientX, x0: dX(), on: false }; });
    v.addEventListener("pointermove", function (e) {
      if (!st || e.pointerId !== st.id) return;
      var dx = e.clientX - st.x;
      if (!st.on && Math.abs(dx) > 8) { st.on = true; v.classList.add("drag"); try { v.setPointerCapture(st.id); } catch (er) { } }
      if (st.on) $("#dtrack").style.transform = "translateX(" + (st.x0 + dx) + "px)";
    });
    function end(e) {
      if (!st || e.pointerId !== st.id) return;
      var s = st, tl = dTiles(); st = null; v.classList.remove("drag");
      if (!s.on) return;
      until = Date.now() + 400; /* el clic que llega al soltar no debe elegir un día */
      carStep(Math.round(-(e.clientX - s.x) / ((tl[1] ? tl[1].offsetLeft - tl[0].offsetLeft : 72) || 72)));
    }
    v.addEventListener("pointerup", end); v.addEventListener("pointercancel", end);
    v.addEventListener("click", function (e) { if (Date.now() < until) { e.stopPropagation(); e.preventDefault(); } }, true);
    v.addEventListener("wheel", function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; /* el scroll vertical sigue moviendo la página */
      e.preventDefault();
      var now = Date.now(); if (now < wLock) return;
      wAcc += e.deltaX; if (Math.abs(wAcc) > 40) { carStep(wAcc > 0 ? 1 : -1); wAcc = 0; wLock = now + 280; }
    }, { passive: false });
    $("#dcar").addEventListener("keydown", function (e) {
      var d = { ArrowRight: 1, ArrowLeft: -1, Home: -1e3, End: 1e3 }[e.key]; if (!d) return;
      e.preventDefault(); e.stopPropagation(); carStep(d);
      var s = dTiles()[dIdx()]; if (s && e.target.closest && e.target.closest(".dtrack")) s.focus({ preventScroll: true });
    });
  }
  /* urgencias: aviso discreto al pie del paso 1; lleva a WhatsApp, a la llamada o, sin datos, a la pestaña Contacto */
  function urgHTML() {
    var wa = waLink("Hola " + firstName() + ", tengo una urgencia dental."), href = wa || (p.phone ? telHref(p.phone) : "");
    return '<p class="urg">Urgencia dental: ' + (href ? '<a href="' + esc(href) + '"' + (wa ? ' target="_blank" rel="noopener"' : "") + ">contáctanos</a>" : '<button type="button" data-go="contacto">contáctanos</button>') + "</p>";
  }
  /* horas ocupadas (agenda compartida); devuelve false mientras carga */
  function ensureBusy() {
    if (!CLOUD || B.offline) return true;
    if (B.busyAt && Date.now() - B.busyAt < 30000) return true;
    if (B.busyLoading) return false;
    var b = B, from = Date.now(), to = from + Math.min(p.ahead || 28, 90) * 864e5 + 864e5;
    b.busyLoading = true;
    N.rpc("agenda_ocupadas", { p_perfil: p.slug, p_desde: new Date(from).toISOString(), p_hasta: new Date(to).toISOString() }).then(function (rows) {
      b.busy = (rows || []).map(function (r) { return { code: r.codigo, s: Date.parse(r.inicio), e: Date.parse(r.fin) }; });
    }, function () { b.busy = []; b.offline = true; }).then(function () {
      b.busyLoading = false; b.busyAt = Date.now();
      if (B === b && tab === "cita" && b.step === 2) renderBook();
    });
    return false;
  }
  function stepSummary(i) {
    if (i === 1 && B.svc) return esc(svc().name);
    if (i === 2 && B.when) return esc(cap(T.text(B.when, tz(), { weekday: "short", day: "numeric", month: "short" }).replace(".", ""))) + " · " + T.hhmm(B.when, tz());
    if (i === 3 && B.form && B.form.name && B.step > 3) return esc(B.form.name);
    return "";
  }
  function renderBook() {
    var m = mine(), view = (m && !B.editing) ? "mine" : "flow", left, body;
    if (view === "mine") {
      var dead = m.estado === "cancelada";
      left = '<div class="rv" style="--d:0"><h2 class="h2">' + (dead ? "Cita<br><em>cancelada.</em>" : "Tu<br><em>cita.</em>") + '</h2>' + (dead ? "" : '<p class="note">Código <b>' + esc(m.code) + "</b>. La puedes mover o cancelar cuando quieras.</p>") + "</div>";
      body = mineHTML(m);
    } else {
      var st = STEPS.map(function (s, i) {
        var n = i + 1, cls = B.step === n ? "on" : (n < B.step ? "done" : ""), can = n < B.step;
        return '<li class="' + cls + '"><button type="button" data-act="step" data-v="' + n + '"' + (can ? "" : " disabled") + '><span class="n">' + (n < B.step ? ic("check") : n) + '</span><span class="lbl">' + s + "<small>" + stepSummary(n) + "</small></span></button></li>";
      }).join("");
      left = '<div class="rv" style="--d:0"><h2 class="h2">Agenda<br><em>tu cita.</em></h2><ol class="stepper">' + st + "</ol></div>";
      body = stepHTML();
    }
    $("#p-cita").innerHTML = '<div class="book">' + left + '<div class="book-r glass rv" style="--d:2" id="bookBody">' + body + "</div></div>";
    carInit();
  }
  function head(t) { return '<div class="bh"><h3>' + t + "</h3></div>"; }
  function back() { return '<button class="btn" type="button" data-act="back">' + ic("back") + " Atrás</button>"; }
  function stepHTML() {
    var s = B.step, html = "";
    if (s > 1 && !svc()) s = B.step = 1; /* el servicio guardado ya no existe: vuelve a elegir */
    if (s === 1) {
      html = head("¿Qué necesitas?") + '<div class="opts">' + (p.services || []).map(function (x) {
        return '<button type="button" class="opt" data-act="svc" data-v="' + esc(x.id) + '" aria-pressed="' + (B.svc === x.id) + '"><span class="oi">' + ic(x.icon || "check") + "</span><span><b>" + esc(x.name) + "</b><small>" + esc(x.desc || x.duration + " min") + '</small></span><span class="pr">' + esc(x.price || "") + "</span></button>";
      }).join("") + "</div>" + urgHTML();
    } else if (s === 2) {
      if (!ensureBusy()) return head("¿Cuándo te viene bien?") + '<p class="dim loading">Buscando horarios…</p><div class="bf">' + back() + "</div>";
      var dur = svc().duration, days = availDays(dur);
      if (!days.length) html = head("¿Cuándo te viene bien?") + '<p class="dim">Por ahora no hay horarios abiertos. Escríbeme y lo resolvemos.</p><div class="bf">' + back() + "</div>";
      else {
        if (!B.dayKey || !days.some(function (d) { return d.k === B.dayKey; })) B.dayKey = days[0].k;
        var day = days.filter(function (d) { return d.k === B.dayKey; })[0], si = days.indexOf(day), pre = "", post = "";
        /* días de relleno tenues a cada extremo: así el elegido siempre queda al centro con vecinos a los dos lados */
        function ghost(a, k) { return '<span class="day ghost" aria-hidden="true" style="--k:' + k + '"><small>' + T.dayText(a.y, a.m, a.d, { weekday: "short" }).replace(".", "") + "</small><b>" + a.d + "</b></span>"; }
        for (var g = 3; g >= 1; g--) pre += ghost(T.addDays(days[0].y, days[0].m, days[0].d, -g), g + si);
        for (g = 1; g <= 3; g++) post += ghost(T.addDays(days[days.length - 1].y, days[days.length - 1].m, days[days.length - 1].d, g), g + days.length - 1 - si);
        html = head("¿Cuándo te viene bien?") + '<div class="mid"><span class="month" id="month">' + monthHTML(monthOf(day)) + "</span>" +
          '<div class="dcar" id="dcar"><button type="button" class="dnav prev" data-act="dprev" aria-label="Día anterior"' + (si ? "" : " disabled") + ">" + ic("chev") + "</button>" +
          '<div class="dview" id="dview"><div class="dtrack" id="dtrack" role="group" aria-label="Días disponibles">' + pre + days.map(function (d, i) { return '<button type="button" class="day" data-act="day" data-v="' + d.k + '" data-m="' + esc(monthOf(d)) + '" style="--k:' + Math.abs(i - si) + '" tabindex="' + (i === si ? 0 : -1) + '" aria-pressed="' + (i === si) + '"><small>' + T.dayText(d.y, d.m, d.d, { weekday: "short" }).replace(".", "") + "</small><b>" + d.d + "</b></button>"; }).join("") + post + "</div></div>" +
          '<button type="button" class="dnav next" data-act="dnext" aria-label="Día siguiente"' + (si < days.length - 1 ? "" : " disabled") + ">" + ic("chev") + "</button></div>" +
          '<div class="tbox" id="tbox">' + timesHTML(day, dur) + "</div>" +
          (B.offline ? '<p class="dim" style="font-size:13px;margin-top:12px;text-align:center">Sin conexión con la agenda: tu solicitud se enviará por mensaje.</p>' : "") + "</div>" +
          '<div class="bf">' + back() + '<button class="btn main" type="button" data-act="next"' + (B.when ? "" : " disabled") + ">Continuar " + ic("arrow") + "</button></div>";
      }
    } else if (s === 3) {
      var ac = acct(), f = B.form || {};
      if (ac) {
        html = head("¿Eres tú?") + '<div class="acard"><span class="av">' + esc((ac.nombre[0] || "") + (ac.apellido[0] || "")).toUpperCase() + '</span><div><span class="mono">Tu usuario</span><b>' + esc(ac.usuario) + "</b><small>" + esc(ac.nombre + " " + ac.apellido) + " · " + esc(fmtCel(ac.celular)) + '</small></div><button class="link" type="button" data-act="notme">No soy yo</button></div>' +
          '<form id="cform" novalidate><label class="fld"><span class="mono">Algo que deba saber (opcional)</span><textarea name="note" rows="2" placeholder="Motivo, dudas, preferencias…">' + esc(f.note || "") + "</textarea></label>" +
          '<div class="err" id="err" role="alert"></div><div class="bf">' + back() + '<button class="btn main" type="submit">Continuar ' + ic("arrow") + "</button></div></form>";
      } else html = B.login ? loginFormHTML("book", B.loginData) : accFormHTML("book", B.draft || oldForm());
    } else {
      var v = svc(), f2 = B.form, old = mine(), lock = B.editing && old && old.cloud; /* al mover una cita de la nube solo cambia la hora */
      html = head("Revisa y confirma") + '<dl class="sum">' +
        '<div><dt class="mono">Servicio</dt><dd>' + esc(v.name) + ' <span class="dim">· ' + v.duration + " min · " + esc(v.price || "") + "</span></dd>" + (lock ? "" : '<button class="ch link" type="button" data-act="step" data-v="1">Cambiar</button>') + "</div>" +
        '<div><dt class="mono">Cuándo</dt><dd>' + T.longDay(B.when, tz()) + " · " + T.hhmm(B.when, tz()) + '</dd><button class="ch link" type="button" data-act="step" data-v="2">Cambiar</button></div>' +
        '<div><dt class="mono">Nombre</dt><dd>' + esc(f2.name) + "</dd>" + (lock ? "" : '<button class="ch link" type="button" data-act="step" data-v="3">Cambiar</button>') + "</div>" +
        '<div><dt class="mono">Usuario</dt><dd>' + esc(f2.usuario || "") + '</dd></div><div><dt class="mono">Contacto</dt><dd>' + esc(f2.phone) + (f2.email ? "<br>" + esc(f2.email) : "") + "</dd></div>" +
        (f2.note ? '<div><dt class="mono">Nota</dt><dd>' + esc(f2.note) + "</dd></div>" : "") + "</dl>" +
        '<div class="err" id="err" role="alert">' + esc(B.err || "") + '</div><div class="bf">' + back() + '<button class="btn main" type="button" data-act="confirm">' + ic("check") + (B.editing ? " Guardar cambio" : " Solicitar cita") + "</button></div>";
    }
    return html;
  }
  function msgText(b) {
    return "Hola " + firstName() + ", soy " + b.name + (b.usuario ? " (usuario " + b.usuario + ")" : "") + ". " + (b.cloud ? "Acabo de agendar" : "Quiero confirmar") + " mi cita (" + b.code + "):\n• " + b.service + "\n• " + T.longDay(b.start, tz()) + ", " + T.hhmm(b.start, tz()) + "\n• Tel: " + b.phone + (b.note ? "\n• " + b.note : "") + "\nGracias.";
  }
  function gcal(b) { var e = b.start + b.duration * 60000; return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(b.service + " · " + (p.company || p.name)) + "&dates=" + T.stamp(b.start) + "/" + T.stamp(e) + "&details=" + encodeURIComponent("Código " + b.code + ". " + (p.phone || "")) + "&location=" + encodeURIComponent(p.address || ""); }
  function ics(b) {
    var e = b.start + b.duration * 60000, z = function (t) { return String(t).replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n"); };
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tarjeta digital//ES", "BEGIN:VEVENT", "UID:" + b.code + "@" + p.slug, "DTSTAMP:" + T.stamp(Date.now()), "DTSTART:" + T.stamp(b.start), "DTEND:" + T.stamp(e), "SUMMARY:" + z(b.service + " · " + (p.company || p.name)), "LOCATION:" + z(p.address || ""), "DESCRIPTION:" + z("Código " + b.code), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  }
  function mineHTML(m) {
    var past = m.start < Date.now(), dead = m.estado === "cancelada";
    if (B.cancelled || dead) {
      var o = B.cancelled || m;
      return '<div class="ok x"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></div><div class="bh"><h3>' + (dead && !B.cancelled ? "El consultorio canceló esta cita" : "Cita cancelada") + '</h3></div><p class="dim">' + (dead && !B.cancelled ? "Puedes pedir otro horario cuando quieras." : (m.cloud || (B.cancelled && B.cancelled.cloud) ? "El horario ya quedó libre." : "Si ya la habías enviado, avisa para liberar el horario.")) + '</p><div class="send"><button class="btn main" type="button" data-act="new">Nueva cita</button>' +
        (!o.cloud && p.email ? '<a class="btn" href="mailto:' + esc(p.email) + "?subject=" + encodeURIComponent("Cancelación " + o.code) + "&body=" + encodeURIComponent("Hola, cancelo mi cita " + o.code + ". Gracias.") + '">' + ic("mail") + " Avisar por correo</a>" : "") + "</div>";
    }
    var wa = waLink(msgText(m)), verb = m.cloud ? "Avisar" : "Enviar";
    var send = (wa ? '<a class="btn' + (m.cloud ? "" : " main") + '" href="' + wa + '" target="_blank" rel="noopener">' + ic("whatsapp") + " " + verb + " por WhatsApp</a>" : "") +
      (p.email ? '<a class="btn' + (wa || m.cloud ? "" : " main") + '" href="mailto:' + esc(p.email) + "?subject=" + encodeURIComponent((m.cloud ? "Cita " : "Solicitud de cita ") + m.code) + "&body=" + encodeURIComponent(msgText(m)) + '">' + ic("mail") + " " + verb + " por correo</a>" : "") +
      (!wa && p.phone && !m.cloud ? '<a class="btn" href="' + telHref(p.phone) + '">' + ic("phone") + " Llamar</a>" : "");
    var ask = B.confirmCancel ? '<div class="mini"><span>¿Cancelar tu cita?</span><button class="link danger" type="button" data-act="cancel-yes">Sí, cancelar</button><button class="link" type="button" data-act="cancel-no">Mantenerla</button></div>' : '<div class="mini"><button class="link" type="button" data-act="resched">Reprogramar</button><button class="link danger" type="button" data-act="cancel">Cancelar cita</button></div>';
    var lab = past ? "Cita pasada" : (m.cloud ? (m.estado === "confirmada" ? "Confirmada" : (B.just ? "Cita registrada · por confirmar" : "Por confirmar")) : (B.just ? "Solicitud lista" : "Cita guardada"));
    var info = B.just ? (m.cloud ? "Ya quedó en la agenda de " + esc(p.company || p.name) + ". Te confirmarán por WhatsApp o correo; si quieres, avísale tú también." : "Envíala para que quede confirmada. Se guarda también en este dispositivo.") : (m.cloud && m.estado !== "confirmada" && !past ? "Está en la agenda. Falta que el consultorio la confirme." : "");
    return '<div class="ok"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div>' +
      '<div class="bh"><span class="mono st-' + (m.cloud ? m.estado : "local") + '">' + lab + "</span><h3>" + T.longDay(m.start, tz()) + " · " + T.hhmm(m.start, tz()) + '</h3></div><div class="code">' + esc(m.code) + "</div>" +
      '<dl class="sum"><div><dt class="mono">Servicio</dt><dd>' + esc(m.service) + ' <span class="dim">· ' + m.duration + ' min</span></dd></div><div><dt class="mono">A nombre de</dt><dd>' + esc(m.name) + "</dd></div>" + (m.usuario ? '<div><dt class="mono">Usuario</dt><dd>' + esc(m.usuario) + "</dd></div>" : "") + "</dl>" +
      (info ? '<p class="dim" style="margin-top:16px;font-size:14px">' + info + "</p>" : "") +
      '<div class="send">' + send + '</div><div class="send"><a class="btn sm" href="' + gcal(m) + '" target="_blank" rel="noopener">' + ic("calendar") + ' Google Calendar</a><button class="btn sm" type="button" data-act="ics">' + ic("download") + " Apple / Outlook (.ics)</button></div>" + ask;
  }
  function bookSwap() { var b = $("#p-cita"); renderBook(); $$(".rv", b).forEach(function (e) { e.style.animation = "none"; }); var bb = $("#bookBody"); if (bb) bb.classList.add("swap"); }
  /* la cita del visitante puede haber cambiado en el consultorio (confirmada, movida, cancelada) */
  function syncMine() {
    var m = mine(); if (!CLOUD || !m || !m.cloud || !m.token) return;
    N.rpc("agenda_mia", { p_codigo: m.code, p_token: m.token }).then(function (r) {
      if (!r || !r.ok) return;
      var s = Date.parse(r.inicio); if (r.estado === m.estado && s === m.start) return;
      m.estado = r.estado; m.start = s; saveMine(m); if (tab === "cita" && !B.editing && !B.cancelled) renderBook();
    }, function () { });
  }
  /* ---------- formularios de la cuenta (paso 3 de la cita y página "Mi usuario") ---------- */
  function accFormHTML(ctx, f) {
    var book = ctx === "book";
    return '<form id="aform" data-ctx="' + ctx + '" novalidate autocomplete="on">' + (book ? head("Crea tu usuario") : "") +
      '<div class="two k2"><label class="fld"><span class="mono">Nombre</span><input name="nombre" autocomplete="given-name" value="' + esc(f.nombre || "") + '" placeholder="Ana"></label>' +
      '<label class="fld"><span class="mono">Apellido</span><input name="apellido" autocomplete="family-name" value="' + esc(f.apellido || "") + '" placeholder="Pérez"></label></div>' +
      '<div class="two"><label class="fld"><span class="mono">Celular</span><input name="celular" type="tel" autocomplete="tel" inputmode="tel" value="' + esc(f.celular || "") + '" placeholder="33 0000 0000"></label>' +
      '<label class="fld"><span class="mono">Correo</span><input name="correo" type="email" autocomplete="email" value="' + esc(f.correo || "") + '" placeholder="tu@correo.com"></label></div>' +
      (book ? '<label class="fld"><span class="mono">Algo que deba saber (opcional)</span><textarea name="note" rows="2" placeholder="Motivo, dudas, preferencias…">' + esc(f.note || "") + "</textarea></label>" : "") +
      '<p class="hint" id="uPrev">' + prevHTML(f) + "</p>" + consentHTML(f) + '<div class="err" id="aerr" role="alert"></div>' +
      '<div class="bf">' + (book ? back() : "") + '<button class="btn main" type="submit">' + (book ? "Crear usuario " : "Crear mi usuario ") + ic("arrow") + "</button></div>" +
      (CLOUD && book ? '<div class="sw"><button class="link" type="button" data-act="haveuser">Ya tengo usuario</button></div>' : "") + "</form>";
  }
  /* aviso de privacidad (obligatorio) y avisos de la cita (opcionales, solo los canales que el consultorio ya tiene listos) */
  function privHref() { return "privacidad.html?p=" + encodeURIComponent(p.slug); }
  function avisosHTML(f) {
    return (AV.indexOf("correo") >= 0 ? '<label class="chk"><input type="checkbox" name="avc"' + (f.avc ? " checked" : "") + "><span>Avisarme de mi cita por correo.</span></label>" : "") +
      (AV.indexOf("whatsapp") >= 0 ? '<label class="chk"><input type="checkbox" name="avw"' + (f.avw ? " checked" : "") + "><span>Avisarme de mi cita por WhatsApp.</span></label>" : "");
  }
  function consentHTML(f) {
    f = f || {};
    return '<div class="cons"><label class="chk"><input type="checkbox" name="priv"' + (f.priv ? " checked" : "") + '><span>Acepto el <a class="link" href="' + privHref() + '" target="_blank" rel="noopener">aviso de privacidad</a>.</span></label>' + avisosHTML(f) + "</div>";
  }
  function prefsHTML(a) {
    if (!CLOUD || !a.cloud || !AV.length) return "";
    return '<form id="pform" class="prefs" novalidate><span class="mono">Avisos de mi cita</span><div class="cons">' + avisosHTML(a) + '</div><div class="err" id="perr" role="alert"></div><div class="send"><button class="btn sm" type="submit">Guardar avisos</button></div></form>';
  }
  function prevHTML(f) { var u = userBase((f && f.nombre) || "", (f && f.apellido) || ""); return u.length >= 4 ? "Tu usuario será: <b>" + esc(u) + "</b>" : "Tu usuario se arma solo con tu nombre y las 2 primeras letras de tu apellido."; }
  function loginFormHTML(ctx, f) {
    f = f || {}; var book = ctx === "book";
    return '<form id="lform" data-ctx="' + ctx + '" novalidate autocomplete="on">' + (book ? head("Entra con tu usuario") : "") +
      '<label class="fld"><span class="mono">Usuario</span><input name="usuario" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" value="' + esc(f.usuario || "") + '" placeholder="anape"></label>' +
      '<label class="fld"><span class="mono">Celular</span><input name="celular" type="tel" autocomplete="tel" inputmode="tel" placeholder="33 0000 0000"></label>' +
      '<p class="hint">¿No recuerdas tu usuario? Créalo otra vez con tus mismos datos y te devolvemos el tuyo.</p><div class="err" id="aerr" role="alert">' + esc(f.err || "") + "</div>" +
      '<div class="bf">' + (book ? back() : "") + '<button class="btn main" type="submit">Entrar ' + ic("arrow") + "</button></div>" +
      (book ? '<div class="sw"><button class="link" type="button" data-act="newuser">Soy nuevo</button></div>' : "") + "</form>";
  }
  var AC = "nuevo"; /* pestaña de "Mi usuario": nuevo | entrar */
  function renderCuenta() {
    var a = acct(), left, body, el = $("#p-cuenta"); if (!el) return;
    if (a) {
      var m = mine();
      left = '<div class="rv" style="--d:0"><h2 class="h2">Hola,<br><em>' + esc(a.nombre.split(" ")[0]) + '.</em></h2><p class="note">Con tu usuario agendas más rápido y ves tu cita desde cualquier teléfono.</p></div>';
      body = '<span class="mono">Tu usuario</span><b class="uname">' + esc(a.usuario) + "</b>" +
        '<dl class="sum"><div><dt class="mono">Nombre</dt><dd>' + esc(a.nombre + " " + a.apellido) + '</dd></div><div><dt class="mono">Celular</dt><dd>' + esc(fmtCel(a.celular)) + '</dd></div><div><dt class="mono">Correo</dt><dd>' + esc(a.correo) + "</dd></div></dl>" +
        prefsHTML(a) + '<div class="send"><button class="btn main" type="button" data-go="cita">' + ic("calendar") + (m ? " Ver mi cita" : " Agendar cita") + '</button></div><div class="sw"><button class="link danger" type="button" data-act="logout">Cerrar sesión</button><a class="link" href="' + privHref() + '" target="_blank" rel="noopener">Aviso de privacidad</a></div>' +
        (a.cloud || !CLOUD ? "" : '<p class="dim" style="font-size:13px;margin-top:14px">Se creó sin conexión: queda guardado en este teléfono y se sube a la agenda con tu próxima cita.</p>');
    } else {
      left = '<div class="rv" style="--d:0"><h2 class="h2">Entra<br><em>en un minuto.</em></h2><p class="note">Nombre, apellido, celular y correo. Tu usuario se arma solo.</p></div>';
      body = (CLOUD ? '<div class="stabs" role="tablist"><button type="button" role="tab" data-ac="nuevo" aria-selected="' + (AC === "nuevo") + '">Soy nuevo</button><button type="button" role="tab" data-ac="entrar" aria-selected="' + (AC === "entrar") + '">Ya tengo usuario</button></div>' : "") + ((CLOUD && AC === "entrar") ? loginFormHTML("cuenta") : accFormHTML("cuenta", oldForm()));
    }
    el.innerHTML = '<div class="book">' + left + '<div class="book-r glass rv" style="--d:2" id="acBody">' + body + "</div></div>";
  }
  function onAcctSubmit(e) {
    e.preventDefault();
    var f = e.target, ctx = f.dataset.ctx;
    if (f.id === "pform") return onPrefs(f);
    if (f.id === "cform") { B.form = acctForm(acct(), f.note.value.trim()); B.err = ""; B.step = 4; return bookSwap(); }
    var err = $("#aerr"), btn = $("button[type=submit]", f), run, sugg = "";
    if (f.id === "aform") {
      var v = { nombre: f.nombre.value.trim(), apellido: f.apellido.value.trim(), celular: f.celular.value.trim(), correo: f.correo.value.trim(), priv: f.priv.checked, avc: !!(f.avc && f.avc.checked), avw: !!(f.avw && f.avw.checked) }, bad = checkAcct(v);
      if (bad) { err.textContent = bad; return; }
      sugg = userBase(v.nombre, v.apellido); run = registerAcct(v);
    } else {
      var uu = f.usuario.value.trim(), cc = f.celular.value.trim();
      if (!uu || digits(cc).length < 8) { err.textContent = "Escribe tu usuario y tu celular."; return; }
      run = loginAcct(uu, cc);
    }
    btn.disabled = true; err.textContent = "";
    run.then(function (a) {
      var note = f.note ? f.note.value.trim() : "", wasNew = a.nuevo, isReg = f.id === "aform";
      applyAcct(a); a = acct();
      toast(!isReg ? "Listo, entraste como " + a.usuario : (wasNew === false ? "Qué bueno verte de nuevo. Tu usuario: " + a.usuario : (a.usuario !== sugg ? sugg + " ya existía. Tu usuario es " + a.usuario : "Tu usuario: " + a.usuario)));
      if (ctx === "book") { B.form = acctForm(a, note); B.err = ""; B.login = false; B.draft = null; B.step = 4; bookSwap(); } else renderCuenta();
    }, function (er) { btn.disabled = false; err.textContent = (er && er.message) || "No pudimos continuar. Inténtalo de nuevo."; });
  }
  /* "Mi usuario": cambiar los avisos de la cita (la base descarta lo pendiente de lo que se quite) */
  function onPrefs(f) {
    var a = acct(), btn = $("button[type=submit]", f), err = $("#perr", f);
    if (!a || !a.cloud) return;
    btn.disabled = true; err.textContent = "";
    N.rpc("cliente_preferencias", { p_perfil: p.slug, p_usuario: a.usuario, p_token: a.token, p_avisos_correo: !!(f.avc && f.avc.checked), p_avisos_whatsapp: !!(f.avw && f.avw.checked) }).then(function (r) {
      btn.disabled = false;
      if (r && r.ok) { a.avc = !!r.avisos_correo; a.avw = !!r.avisos_whatsapp; saveAcct(a); toast("Avisos guardados"); }
      else if (r && r.error === "cliente") err.textContent = "Tu sesión se cerró en este teléfono. Entra de nuevo con tu usuario.";
      else err.textContent = "No pudimos guardar. Inténtalo de nuevo.";
    }, function () { btn.disabled = false; err.textContent = "Sin conexión. Inténtalo de nuevo en un momento."; });
  }
  function finish(b) { saveMine(b); B.editing = false; B.just = true; B.cancelled = null; B.err = ""; B.busyAt = null; bookSwap(); window.scrollTo(0, 0); }
  function doConfirm(retry) {
    var f = B.form, s = svc(), old = mine(), editing = B.editing && old, btn = $("[data-act=confirm]"), ac = acct();
    if (btn) { btn.disabled = true; btn.lastChild.textContent = " Enviando…"; }
    var b = { code: (editing && !retry) ? old.code : newCode(), token: (editing && old.cloud) ? old.token : (ac ? ac.token : newToken()), svcId: s.id, service: s.name, duration: s.duration, start: B.when, name: f.name, phone: f.phone, email: f.email, usuario: f.usuario || (ac && ac.usuario) || "", note: f.note, cloud: false, estado: "pendiente" };
    if (!CLOUD || B.offline) return finish(b);
    var moving = editing && old.cloud, iso = new Date(B.when).toISOString();
    var call = moving ? N.rpc("agenda_mover", { p_codigo: old.code, p_token: old.token, p_inicio: iso })
      : ensureCloudAcct().then(function (a2) {
        if (!a2 || !a2.cloud) { B.offline = true; return { ok: "local" }; } /* el usuario no pudo subirse: queda como solicitud por mensaje */
        b.token = a2.token; b.usuario = a2.usuario;
        return N.rpc("agenda_reservar", { p_perfil: p.slug, p_codigo: b.code, p_inicio: iso, p_duracion: s.duration, p_servicio: s.name, p_usuario: a2.usuario, p_token: a2.token, p_nota: f.note || null });
      });
    call.then(function (r) {
      if (r && r.ok === "local") return finish(b);
      if (r && r.ok) { b.cloud = true; b.estado = r.estado || "pendiente"; return finish(b); }
      var er = r && r.error;
      if (er === "ocupado" || er === "pasado" || er === "lejano") { toast(er === "ocupado" ? "Ese horario se acaba de ocupar. Elige otro." : "Ese horario ya no está disponible."); B.when = null; B.busyAt = null; B.step = 2; return bookSwap(); }
      if (er === "limite") { B.err = "Ya tienes 3 citas pendientes con este celular. Cancela una para pedir otra."; return bookSwap(); }
      if (er === "cliente") { var a3 = acct(); B.login = true; B.loginData = { usuario: a3 ? a3.usuario : "", err: "Tu sesión se cerró en este teléfono. Entra con tu usuario y celular." }; saveAcct(null); B.step = 3; B.err = ""; return bookSwap(); }
      if (er === "codigo" && !retry) return doConfirm(true);
      if (er === "perfil" || er === "no_encontrada") { B.offline = true; return finish(b); } /* agenda sin preparar: queda como solicitud por mensaje */
      B.err = "No pudimos guardar tu cita. Inténtalo de nuevo."; bookSwap();
    }, function () { B.offline = true; finish(b); }); /* sin conexión: respaldo por mensaje */
  }
  function bookAct(a, v) {
    if (a === "svc") { B.svc = v; B.when = null; B.step = 2; bookSwap(); }
    else if (a === "day") carGo(v);
    else if (a === "dprev" || a === "dnext") carStep(a === "dnext" ? 1 : -1);
    else if (a === "time") {
      B.when = +v; $$(".time").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.v === v); });
      var old = mine(), lock = B.editing && old && old.cloud;
      setTimeout(function () { if (B.step !== 2) return; B.step = lock ? 4 : 3; if (!B.form) B.form = {}; bookSwap(); }, 240);
    }
    else if (a === "next") { B.step = 3; if (!B.form) B.form = {}; bookSwap(); }
    else if (a === "back") { B.step = Math.max(1, B.step - 1); B.err = ""; bookSwap(); }
    else if (a === "step") { B.step = +v; B.err = ""; if (B.step === 2) B.busyAt = null; bookSwap(); }
    else if (a === "confirm") doConfirm();
    else if (a === "haveuser") { B.login = true; B.loginData = null; bookSwap(); }
    else if (a === "newuser") { B.login = false; bookSwap(); }
    else if (a === "notme") { doLogout(); B.login = false; B.draft = null; bookSwap(); }
    else if (a === "resched") { var m = mine(), ac = acct(); B = { step: (p.services || []).some(function (x) { return x.id === m.svcId; }) ? 2 : 1, editing: true, svc: m.svcId, form: ac ? acctForm(ac, m.note) : { name: m.name, phone: m.phone, email: m.email, usuario: m.usuario || "", note: m.note } }; bookSwap(); }
    else if (a === "cancel") { B.confirmCancel = true; renderBook(); }
    else if (a === "cancel-no") { B.confirmCancel = false; renderBook(); }
    else if (a === "cancel-yes") {
      var o = mine(), done = function () { saveMine(null); B = { step: 1, cancelled: o }; renderBookCancelled(o); };
      if (o.cloud) N.rpc("agenda_cancelar", { p_codigo: o.code, p_token: o.token }).then(function (r) { if (r && (r.ok || r.error === "no_encontrada")) done(); else toast("No pudimos cancelar. Inténtalo de nuevo."); }, function () { toast("Sin conexión. Inténtalo de nuevo."); });
      else done();
    }
    else if (a === "new") { if (mine() && mine().estado === "cancelada") saveMine(null); B = { step: 1 }; bookSwap(); }
    else if (a === "ics") { download("cita-" + mine().code + ".ics", ics(mine()), "text/calendar;charset=utf-8"); toast("Evento descargado"); }
  }
  function renderBookCancelled(o) {
    $("#p-cita").innerHTML = '<div class="book"><div><h2 class="h2">Hasta<br><em>pronto.</em></h2></div><div class="book-r glass swap" id="bookBody">' + mineHTML(o) + "</div></div>";
  }

  /* ---------- 4 · tarjeta ---------- */
  function renderContact() {
    $("#p-contacto").innerHTML = '<div class="ctc"><div class="rv" style="--d:1"><div class="cardwrap" id="cw"><div class="card" id="card"><div class="card-in">' + cardFaces() + '</div></div></div>' +
      '<div class="card-ctl"><button class="btn sm" type="button" data-act="flip">' + ic("flip") + ' Girar tarjeta</button><button class="btn sm" type="button" data-act="qrsvg">' + ic("download") + " Descargar QR</button>" + '</div></div>' +
      '<div class="rv" style="--d:2"><h2 class="giant ch" data-max="100" data-scale=".71"><span class="l2">¡Contáctanos!</span></h2><div class="stabs" role="tablist"><button type="button" role="tab" data-st="contacto" aria-selected="true">Contacto</button><button type="button" role="tab" data-st="redes" aria-selected="false">Redes</button><button type="button" role="tab" data-st="empresa" aria-selected="false">Empresa</button></div><div id="stBody">' + stBody() + '</div>' +
      '<div class="save-row"><button class="btn main" type="button" data-act="save">' + ic("userplus") + ' Guardar en mis contactos</button><button class="btn" type="button" data-act="share">' + ic("share") + " Compartir tarjeta</button></div>" + '<div class="legal"><a class="link" href="' + privHref() + '" target="_blank" rel="noopener">Aviso de privacidad</a></div></div></div>';
  }
  function cardFaces() {
    var url = cardUrl(), short = url.replace(/^https?:\/\//, "").replace(/^file:\/\/.*\//, "");
    var qr = ""; try { qr = QR.svg(url, { size: 190, color: "#111114", quiet: 1 }); } catch (e) { qr = ""; }
    return '<div class="face front"><div class="fc-top"><i>' + esc(inits(p)) + '</i><span class="mono">' + esc(p.company || "") + '</span></div><div><div class="fc-nm">' + esc(p.name) + '</div><div class="fc-rl">' + esc(p.role) + '</div><div class="fc-ct">' + esc(p.phone || "") + "<br>" + esc(p.email || "") + "</div></div></div>" +
      '<div class="face back"><div class="qrbox">' + qr + '</div><span class="mono">Escanea y guárdame</span><span class="mono" style="letter-spacing:.04em;text-transform:none;opacity:.75;overflow-wrap:anywhere">' + esc(short) + "</span></div>";
  }
  function row(icon, label, val, href, copyVal, ext) {
    var inner = '<span class="ci">' + ic(icon) + '</span><span style="min-width:0"><span class="mono">' + label + "</span><b>" + val + "</b></span>";
    var cp = copyVal ? '<span class="cp" role="button" tabindex="0" data-copy="' + esc(copyVal) + '" aria-label="Copiar" title="Copiar">' + ic("copy") + "</span>" : "";
    return href ? '<a class="crow" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ">" + inner + cp + "</a>" : '<div class="crow">' + inner + "</div>";
  }
  function stBody() {
    if (stSel === "contacto") {
      var map = p.address ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(p.address) : "";
      return (p.phone ? row("phone", "Teléfono", esc(p.phone), telHref(p.phone), p.phone) : "") + (waLink() ? row("whatsapp", "WhatsApp", esc(p.whatsapp), waLink(), p.whatsapp, 1) : "") +
        (p.email ? row("mail", "Correo", esc(p.email), "mailto:" + p.email, p.email) : "") + (p.web ? row("globe", "Sitio web", esc(p.web.replace(/^https?:\/\//, "").replace(/\/$/, "")), p.web, p.web, 1) : "") +
        (p.address ? row("pin", "Dirección", esc(p.address), map, p.address, 1) : "") + (p.hours ? row("clock", "Horario", esc(p.hours)) : "");
    }
    if (stSel === "redes") return (p.social || []).map(function (s) { return '<a class="crow sc" href="' + esc(s.url) + '" target="_blank" rel="noopener"><span class="ci">' + ic(s.k && document.getElementById("i-" + s.k) ? s.k : "link") + '</span><span><span class="mono">' + esc(s.label) + "</span><b>" + esc(s.handle) + '</b></span><span class="cp">' + ic("arrow") + "</span></a>"; }).join("");
    return '<dl class="tbl">' + (p.business || []).map(function (r) { return '<div><dt class="mono">' + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") + "</dl>";
  }

  /* ---------- navegación ---------- */
  function show(t, scroll) {
    tab = t;
    $$(".panel").forEach(function (el) { el.classList.toggle("on", el.dataset.panel === t); });
    $$("#tabs button").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.tab === t); });
    var ab = $("#acct"); if (ab) ab.classList.toggle("cur", t === "cuenta");
    if (t === "cuenta") renderCuenta();
    if (t === "cita") { syncMine(); carInit(); }
    if (t === "panel" && window.Panel) window.Panel.mount($("#p-panel"), p, { esc: esc, ic: ic, toast: toast, digits: digits, firstName: firstName, fmtCel: fmtCel });
    else if (window.Panel) window.Panel.leave();
    if (scroll !== false) window.scrollTo(0, 0);
    topSize();
    fit(); hsLayout();
  }
  /* encabezado: 29 % más chico al bajar y en las demás pestañas */
  function topSize() {
    var t = $("#top"); if (!t) return;
    t.classList.toggle("scrolled", window.scrollY > 4);
    t.classList.toggle("compact", tab !== "perfil" || window.scrollY > 24);
  }
  function toCv() { var c = $("#pfCv"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }
  function go(t) {
    var h = "#/" + p.slug + (t === "perfil" ? "" : "/" + t);
    if (location.hash === h) { show(ALIAS[t] || t); if (t === "cv") toCv(); } else location.hash = h;
  }
  function route() {
    var seg = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean), slug = seg[0];
    if (CFG.only && P[CFG.only]) slug = CFG.only; else if (!P[slug]) slug = CFG.default && P[CFG.default] ? CFG.default : Object.keys(P)[0];
    var raw = seg[1], t = ALIAS[raw] || raw;
    if (t !== "panel" && t !== "cuenta" && !TABS.some(function (x) { return x[0] === t; })) t = "perfil";
    if (!p || p.slug !== slug) mount(slug);
    show(t);
    if (raw === "cv") toCv();
  }
  /* titular gigante: el tamaño más grande que cabe */
  function fit() {
    $$(".giant").forEach(function (h) {
      var box = h.parentElement; if (!box || !box.offsetWidth) return;
      var small = innerWidth <= 960, s = Math.min(small ? 96 : 230, innerHeight * (small ? .14 : .2), innerWidth * (small ? .2 : .17), +h.dataset.max || 1e4);
      h.style.setProperty("--fs", s + "px");
      for (var g = 0; g < 30 && h.scrollWidth > box.clientWidth + 1 && s > 30; g++) { s = Math.max(30, s * Math.min(.96, box.clientWidth / h.scrollWidth)); h.style.setProperty("--fs", s + "px"); }
      if (+h.dataset.scale) h.style.setProperty("--fs", s * h.dataset.scale + "px"); /* data-scale: reduce el tamaño ya ajustado (ej. .71 = 29 % más chico) */
    });
  }

  /* ---------- eventos ---------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-go],[data-tab],[data-act],[data-cv],[data-st],[data-copy],[data-ac]"); if (!el) return;
    if (el.dataset.copy != null && el.classList.contains("cp")) { e.preventDefault(); e.stopPropagation(); copy(el.dataset.copy, "Copiado"); return; }
    if (el.dataset.ac) { AC = el.dataset.ac; renderCuenta(); return; }
    if (el.dataset.go) { go(el.dataset.go); return; }
    if (el.dataset.tab) { go(el.dataset.tab); return; }
    if (el.dataset.cv) { cvSel = el.dataset.cv; $$("[data-cv]").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.cv === cvSel); }); cvShow(); cvTabs(); return; }
    if (el.dataset.st) { stSel = el.dataset.st; $$("[data-st]").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.st === stSel); }); var sb = $("#stBody"); sb.innerHTML = stBody(); sb.classList.remove("swap"); void sb.offsetWidth; sb.classList.add("swap"); return; }
    var a = el.dataset.act; if (!a) return;
    if (a === "save") saveContact();
    else if (a === "logout") { doLogout(); B = { step: 1 }; renderCuenta(); toast("Sesión cerrada"); }
    else if (a === "share") share();
    else if (a === "flip") $("#card").classList.toggle("flip");
    else if (a === "qrsvg") { download("qr-" + p.slug + ".svg", QR.svg(cardUrl(), { size: 1024, quiet: 4 }), "image/svg+xml"); toast("QR descargado"); }
    else bookAct(a, el.dataset.v);
  });
  document.addEventListener("keydown", function (e) {
    if (e.target.matches && e.target.matches("[data-copy]") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); copy(e.target.dataset.copy); return; }
    if (e.target.closest && e.target.closest("input,textarea,select,.dcar,.hs-stage,.wk,.fm,.qt")) return; /* en esos, las flechas son suyas */
    var i = TABS.map(function (t) { return t[0]; }).indexOf(tab);
    if (i < 0) return;
    if (e.key === "ArrowRight" && i < TABS.length - 1) go(TABS[i + 1][0]); else if (e.key === "ArrowLeft" && i > 0) go(TABS[i - 1][0]);
  });
  /* Trabajos (botones), Formación (años) y Clientes (puntos) */
  document.addEventListener("click", function (e) {
    var b = CS && e.target.closest("[data-wk],[data-fm],[data-qt]"); if (!b) return;
    if (b.dataset.wk) csGo(+b.dataset.wk); else csSet(+(b.dataset.fm != null ? b.dataset.fm : b.dataset.qt));
  });
  document.addEventListener("submit", function (e) { if (/^(aform|lform|cform|pform)$/.test(e.target.id)) onAcctSubmit(e); });
  /* vista previa del usuario mientras escribe, y borrador por si regresa un paso */
  document.addEventListener("input", function (e) {
    var f = e.target.form; if (!f || f.id !== "aform") return;
    var d = { nombre: f.nombre.value, apellido: f.apellido.value, celular: f.celular.value, correo: f.correo.value, note: f.note ? f.note.value : "", priv: f.priv.checked, avc: !!(f.avc && f.avc.checked), avw: !!(f.avw && f.avw.checked) };
    if (f.dataset.ctx === "book") B.draft = d;
    var h = $("#uPrev"); if (h) h.innerHTML = prevHTML(d);
  });
  document.addEventListener("click", function (e) { var c = e.target.closest("#card"); if (c && !e.target.closest("a,button")) c.classList.toggle("flip"); });

  /* profundidad: las piezas se mueven distinto con el puntero */
  var raf = 0;
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch" || raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      var x = (e.clientX / innerWidth - .5) * 2, y = (e.clientY / innerHeight - .5) * 2;
      if (tab === "perfil") $$("#p-perfil [data-z]").forEach(function (el) { var z = +el.dataset.z; el.style.translate = (-x * z).toFixed(1) + "px " + (-y * z).toFixed(1) + "px"; });
      if (tab === "contacto") { var cw = $("#card"); if (cw) { cw.style.setProperty("--ry", (x * 9).toFixed(1) + "deg"); cw.style.setProperty("--rx", (-y * 6).toFixed(1) + "deg"); } }
    });
  }, { passive: true });
  window.addEventListener("hashchange", route);
  var rz; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { fit(); dCenter(); timesFit(); hsLayout(); }, 80); });
  window.addEventListener("scroll", topSize, { passive: true });
  /* tocar el encabezado recarga la página y vuelve a la vista inicial (el ícono de usuario sigue abriendo la cuenta) */
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  $("#top").addEventListener("click", function (e) {
    if (e.target.closest(".acct")) return;
    e.preventDefault();
    history.replaceState(null, "", location.pathname + location.search);
    window.scrollTo(0, 0);
    location.reload();
  });
  var typingT;
  document.addEventListener("focusin", function (e) { if (e.target.matches && e.target.matches("input,textarea,select")) { clearTimeout(typingT); document.body.classList.add("typing"); } });
  document.addEventListener("focusout", function () { clearTimeout(typingT); typingT = setTimeout(function () { document.body.classList.remove("typing"); }, 150); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && tab === "cita") syncMine(); });

  route();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fit(); });
  window.__tarjetas = { go: go, state: function () { return { p: p && p.slug, tab: tab, B: B, cloud: CLOUD }; } };
})();
