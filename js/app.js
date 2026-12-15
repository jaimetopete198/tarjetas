/* ============================================================
   TARJETA DIGITAL · lógica
   Ruta:  #/<perfil>  ·  #/<perfil>/cv  ·  #/<perfil>/cita  ·  #/<perfil>/contacto
   Sin servidor: la cita se guarda en el teléfono de quien la pide y se
   envía por WhatsApp o correo (ver README para conectar una agenda real).
   ============================================================ */
(function () {
  "use strict";
  var P = window.PROFILES || {}, CFG = window.TARJETAS || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ic = function (n, c) { return '<svg class="i ' + (c || "") + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  var pad = function (n) { return String(n).padStart(2, "0"); };

  var TABS = [["inicio", "Presentación", "user"], ["cv", "Currículum", "briefcase"], ["cita", "Cita", "calendar"], ["contacto", "Tarjeta", "id"]];
  var p = null, tab = "inicio", cvSel = "hago", stSel = "contacto";
  var B = {}; /* estado de la cita */

  /* ---------- utilidades ---------- */
  function store(k, v) { try { if (v === undefined) { var r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function digits(s) { return String(s || "").replace(/[^\d]/g, ""); }
  function telHref(s) { return "tel:" + String(s || "").replace(/[^\d+]/g, ""); }
  function waLink(text) { var n = digits(p.whatsapp); return n ? "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : "") : ""; }
  function baseUrl() { var b = CFG.baseUrl || (location.origin && location.origin !== "null" ? location.origin + location.pathname : location.href.split("#")[0]); return b.replace(/#.*$/, ""); }
  function cardUrl() { return baseUrl() + "#/" + p.slug; }
  function splitName(n) { var t = String(n).trim().split(/\s+/); if (t.length < 2) return [n, ""]; var last = t.pop(); return [t.join(" "), last]; }
  function inits(prof) { if (prof.initials) return prof.initials; var t = prof.name.replace(/^(dr\.?|dra\.?|lic\.?|ing\.?|arq\.?|mtro\.?|mtra\.?)\s+/i, "").split(/\s+/); return ((t[0] || "")[0] || "") + ((t[t.length - 1] || "")[0] || ""); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function download(name, text, type) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600); }
  var tt;
  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove("on"); }, 2300); }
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

  /* ---------- montar perfil ---------- */
  function mount(slug) {
    p = P[slug]; tab = "inicio"; cvSel = "hago"; stSel = "contacto"; B = { step: 1 };
    document.documentElement.style.setProperty("--ac", p.accent || "#82786D");
    document.title = p.name + " · " + p.role;
    var ini = inits(p);
    $("#markIni").textContent = ini; $("#markName").textContent = p.company || p.name;
    $("#favicon").href = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="' + (p.accent || "#82786D") + '"/><text x="16" y="21" font-family="Inter,Arial" font-weight="700" font-size="13" text-anchor="middle" fill="#fff">' + esc(ini) + "</text></svg>");
    $("#saveTop").innerHTML = ic("userplus") + '<span class="lbl">Guardar contacto</span>';
    $("#tabs").innerHTML = TABS.map(function (t) { return '<button type="button" role="tab" data-tab="' + t[0] + '" aria-selected="false">' + ic(t[2]) + "<span>" + t[1] + "</span></button>"; }).join("");
    $("#p-inicio").innerHTML = inicioHTML();
    renderCV(); renderBook(); renderContact();
  }

  /* ---------- 1 · presentación ---------- */
  function inicioHTML() {
    var nm = splitName(p.name), st = p.stats || [];
    var acts = '<button class="btn main" type="button" data-go="cita">Agendar cita ' + ic("arrow") + "</button>" +
      (p.phone ? '<a class="ico" href="' + telHref(p.phone) + '" aria-label="Llamar" title="Llamar">' + ic("phone") + "</a>" : "") +
      (waLink() ? '<a class="ico" href="' + waLink("Hola " + nm[0].split(" ").pop() + ", vi tu tarjeta.") + '" target="_blank" rel="noopener" aria-label="WhatsApp" title="WhatsApp">' + ic("whatsapp") + "</a>" : "") +
      (p.email ? '<a class="ico" href="mailto:' + esc(p.email) + '" aria-label="Correo" title="Correo">' + ic("mail") + "</a>" : "") +
      '<button class="ico" type="button" data-act="save" aria-label="Guardar contacto" title="Guardar contacto">' + ic("userplus") + "</button>" +
      '<button class="ico" type="button" data-act="share" aria-label="Compartir" title="Compartir">' + ic("share") + "</button>";
    var chips = st.slice(0, 3).map(function (s, i) { return '<div class="chip c' + (i + 1) + '" data-z="' + [22, 12, 30][i] + '"><b>' + esc(s[0]) + "</b><span>" + esc(s[1]) + "</span></div>"; }).join("");
    var demo = (CFG.demo && Object.keys(P).length > 1) ? '<div class="demo rv" style="--d:5"><span class="mono">Ejemplos</span>' + Object.keys(P).map(function (k) { return '<a href="#/' + k + '" class="' + (k === p.slug ? "on" : "") + '">' + esc(P[k].role) + "</a>"; }).join("") + "</div>" : "";
    return '<div class="hero"><div class="hero-txt">' +
      '<div class="eyebrow mono rv" style="--d:0">' + esc(p.role) + (p.city ? " · " + esc(p.city) : "") + "</div>" +
      '<h1 class="giant rv" style="--d:1"><span>' + esc(nm[0]) + "</span>" + (nm[1] ? '<span class="l2">' + esc(nm[1]) + "</span>" : "") + "</h1>" +
      '<p class="lead rv" style="--d:2">' + esc(p.tagline) + "</p>" +
      '<div class="acts rv" style="--d:3">' + acts + "</div></div>" +
      '<div class="vis rv" style="--d:2" id="vis"><div class="halo"></div><div class="disc" data-z="10"></div>' +
      '<div class="avatar" data-z="5">' + (p.photo ? '<img src="' + esc(p.photo) + '" alt="' + esc(p.name) + '">' : "<b>" + esc(inits(p)) + "</b>") + "</div>" +
      (p.company ? '<div class="tagco" data-z="16">' + esc(p.company) + "</div>" : "") + chips + "</div></div>" + demo;
  }

  /* ---------- 2 · currículum ---------- */
  var CV = [["hago", "Qué hago"], ["estudios", "Dónde estudié"], ["trabajos", "Trabajos"], ["empresas", "Empresas"]];
  function renderCV() {
    var idx = CV.map(function (c, i) { return '<li><button type="button" role="tab" data-cv="' + c[0] + '" aria-selected="' + (c[0] === cvSel) + '"><span class="n">0' + (i + 1) + "</span>" + c[1] + "</button></li>"; }).join("");
    $("#p-cv").innerHTML = '<div class="cv"><div class="rv" style="--d:0"><div class="eyebrow mono">Currículum · ' + esc(p.specialty || p.role) + '</div><ul class="idx" role="tablist" aria-label="Currículum">' + idx + '</ul></div><div class="cv-body glass rv" style="--d:2" id="cvBody">' + cvBody() + "</div></div>";
  }
  function cvBody() {
    if (cvSel === "hago") return '<p class="big">' + esc(p.does) + '</p><div class="tags">' + (p.skills || []).map(function (s) { return "<span>" + esc(s) + "</span>"; }).join("") + "</div>";
    if (cvSel === "estudios") return '<div class="rows">' + (p.studies || []).map(function (s) { return '<div class="row"><span class="mono">' + esc(s.year) + "</span><div><b>" + esc(s.title) + "</b><small>" + esc(s.school) + "</small></div></div>"; }).join("") + "</div>";
    if (cvSel === "trabajos") return '<div class="rows">' + (p.works || []).map(function (w) { return '<div class="row work"><div><b>' + esc(w.title) + "</b><small>" + esc(w.type) + " · " + esc(w.year) + '</small></div><span class="res">' + esc(w.result) + "</span></div>"; }).join("") + "</div>";
    return '<span class="mono cap">He trabajado con</span><div class="cos">' + (p.clients || []).map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("") + "</div>";
  }

  /* ---------- 3 · cita en 4 pasos ---------- */
  var STEPS = ["Servicio", "Día y hora", "Tus datos", "Confirmar"];
  function svc() { return (p.services || []).filter(function (s) { return s.id === B.svc; })[0]; }
  function mine() { return store("tarjetas:cita:" + p.slug); }
  function me() { return store("tarjetas:yo") || {}; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function hhmm(d) { return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function longDay(d) { return cap(new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long" }).format(d)); }
  function slotsFor(date, dur) {
    var r = (p.schedule || {})[date.getDay()]; if (!r) return [];
    var step = p.slot || 30, min = Date.now() + (p.lead || 2) * 3600e3, out = [], taken = {}, m = mine();
    if (m && !B.editing) taken[m.start] = 1;
    for (var t = r[0] * 60; t + dur <= r[1] * 60; t += step) { var d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, t, 0, 0); if (d.getTime() >= min && !taken[d.getTime()]) out.push(d); }
    return out;
  }
  function availDays(dur) {
    var out = [], now = new Date();
    for (var i = 0; i < (p.ahead || 28) && out.length < 14; i++) { var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i); if (slotsFor(d, dur).length) out.push(d); }
    return out;
  }
  function stepSummary(i) {
    if (i === 1 && B.svc) return esc(svc().name);
    if (i === 2 && B.when) return esc(cap(new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short" }).format(B.when)).replace(".", "")) + " · " + hhmm(B.when);
    if (i === 3 && B.form && B.form.name && B.step > 3) return esc(B.form.name);
    return "";
  }
  function renderBook() {
    var m = mine(), view = (m && !B.editing) ? "mine" : "flow", left, body;
    if (view === "mine") {
      left = '<div class="rv" style="--d:0"><div class="eyebrow mono">Cita · ' + esc(p.company || p.name) + '</div><h2 class="h2">Tu<br><em>cita.</em></h2><p class="note">Código <b>' + esc(m.code) + "</b>. La puedes mover o cancelar cuando quieras.</p></div>";
      body = mineHTML(m);
    } else {
      var st = STEPS.map(function (s, i) {
        var n = i + 1, cls = B.step === n ? "on" : (n < B.step ? "done" : ""), can = n < B.step;
        return '<li class="' + cls + '"><button type="button" data-act="step" data-v="' + n + '"' + (can ? "" : " disabled") + '><span class="n">' + (n < B.step ? ic("check") : n) + '</span><span class="lbl">' + s + "<small>" + stepSummary(n) + "</small></span></button></li>";
      }).join("");
      left = '<div class="rv" style="--d:0"><div class="eyebrow mono">Cita · 4 pasos</div><h2 class="h2">Agenda<br><em>tu cita.</em></h2><ol class="stepper">' + st + '</ol></div>';
      body = stepHTML();
    }
    $("#p-cita").innerHTML = '<div class="book">' + left + '<div class="book-r glass rv" style="--d:2" id="bookBody">' + body + "</div></div>";
  }
  function head(n, t) { return '<div class="bh"><span class="mono">Paso ' + n + " de 4</span><h3>" + t + "</h3></div>"; }
  function stepHTML() {
    var s = B.step, html = "";
    if (s === 1) {
      html = head(1, "¿Qué necesitas?") + (p.services || []).map(function (x) {
        return '<button type="button" class="opt" data-act="svc" data-v="' + esc(x.id) + '" aria-pressed="' + (B.svc === x.id) + '"><span class="oi">' + ic(x.icon || "check") + "</span><span><b>" + esc(x.name) + "</b><small>" + x.duration + ' min</small></span><span class="pr">' + esc(x.price || "") + "</span></button>";
      }).join("");
    } else if (s === 2) {
      var dur = svc().duration, days = availDays(dur);
      if (!days.length) html = head(2, "¿Cuándo te viene bien?") + '<p class="dim">Por ahora no hay horarios abiertos. Escríbeme y lo resolvemos.</p>' + '<div class="bf"><button class="btn" type="button" data-act="back">' + ic("back") + " Atrás</button></div>";
      else {
        if (!B.dayKey || !days.some(function (d) { return ymd(d) === B.dayKey; })) B.dayKey = ymd(days[0]);
        var day = days.filter(function (d) { return ymd(d) === B.dayKey; })[0], sl = slotsFor(day, dur);
        html = head(2, "¿Cuándo te viene bien?") + '<span class="month">' + cap(new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" }).format(day)) + "</span>" +
          '<div class="days">' + days.map(function (d) { var k = ymd(d); return '<button type="button" class="day" data-act="day" data-v="' + k + '" aria-pressed="' + (k === B.dayKey) + '"><small>' + new Intl.DateTimeFormat("es-MX", { weekday: "short" }).format(d).replace(".", "") + "</small><b>" + d.getDate() + "</b></button>"; }).join("") + "</div>" +
          '<div class="times">' + sl.map(function (d) { var on = B.when && B.when.getTime() === d.getTime(); return '<button type="button" class="time" data-act="time" data-v="' + d.getTime() + '" aria-pressed="' + !!on + '">' + hhmm(d) + "</button>"; }).join("") + "</div>" +
          '<div class="bf"><button class="btn" type="button" data-act="back">' + ic("back") + ' Atrás</button><button class="btn main" type="button" data-act="next"' + (B.when ? "" : " disabled") + ">Continuar " + ic("arrow") + "</button></div>";
      }
    } else if (s === 3) {
      var f = B.form || {};
      html = head(3, "¿A nombre de quién?") + '<form id="cform" novalidate autocomplete="on">' +
        '<label class="fld"><span class="mono">Nombre</span><input name="name" autocomplete="name" value="' + esc(f.name || "") + '" placeholder="Tu nombre completo"></label>' +
        '<div class="two"><label class="fld"><span class="mono">WhatsApp o teléfono</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" value="' + esc(f.phone || "") + '" placeholder="33 0000 0000"></label>' +
        '<label class="fld"><span class="mono">Correo (opcional)</span><input name="email" type="email" autocomplete="email" value="' + esc(f.email || "") + '" placeholder="tu@correo.com"></label></div>' +
        '<label class="fld"><span class="mono">Algo que deba saber (opcional)</span><textarea name="note" rows="2" placeholder="Motivo, dudas, preferencias…">' + esc(f.note || "") + "</textarea></label>" +
        '<div class="err" id="err" role="alert"></div><div class="bf"><button class="btn" type="button" data-act="back">' + ic("back") + ' Atrás</button><button class="btn main" type="submit">Continuar ' + ic("arrow") + "</button></div></form>";
    } else {
      var v = svc(), f2 = B.form;
      html = head(4, "Revisa y confirma") + '<dl class="sum">' +
        '<div><dt class="mono">Servicio</dt><dd>' + esc(v.name) + ' <span class="dim">· ' + v.duration + ' min · ' + esc(v.price || "") + '</span></dd><button class="ch link" type="button" data-act="step" data-v="1">Cambiar</button></div>' +
        '<div><dt class="mono">Cuándo</dt><dd>' + longDay(B.when) + " · " + hhmm(B.when) + '</dd><button class="ch link" type="button" data-act="step" data-v="2">Cambiar</button></div>' +
        '<div><dt class="mono">Nombre</dt><dd>' + esc(f2.name) + '</dd><button class="ch link" type="button" data-act="step" data-v="3">Cambiar</button></div>' +
        '<div><dt class="mono">Contacto</dt><dd>' + esc(f2.phone) + (f2.email ? "<br>" + esc(f2.email) : "") + "</dd></div>" +
        (f2.note ? '<div><dt class="mono">Nota</dt><dd>' + esc(f2.note) + "</dd></div>" : "") + "</dl>" +
        '<div class="bf"><button class="btn" type="button" data-act="back">' + ic("back") + ' Atrás</button><button class="btn main" type="button" data-act="confirm">' + ic("check") + " Solicitar cita</button></div>";
    }
    return html;
  }
  function msgText(b) {
    var first = splitName(p.name)[0].split(" ").pop();
    return "Hola " + first + ", soy " + b.name + ". Quiero confirmar mi cita (" + b.code + "):\n• " + b.service + "\n• " + longDay(new Date(b.start)) + ", " + hhmm(new Date(b.start)) + "\n• Tel: " + b.phone + (b.note ? "\n• " + b.note : "") + "\nGracias.";
  }
  function calFmt(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "T" + pad(d.getHours()) + pad(d.getMinutes()) + "00"; }
  function gcal(b) { var s = new Date(b.start), e = new Date(b.start + b.duration * 60000); return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(b.service + " · " + (p.company || p.name)) + "&dates=" + calFmt(s) + "/" + calFmt(e) + "&details=" + encodeURIComponent("Código " + b.code + ". " + (p.phone || "")) + "&location=" + encodeURIComponent(p.address || ""); }
  function ics(b) {
    var s = new Date(b.start), e = new Date(b.start + b.duration * 60000), z = function (t) { return String(t).replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n"); };
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tarjeta digital//ES", "BEGIN:VEVENT", "UID:" + b.code + "@" + p.slug, "DTSTAMP:" + calFmt(new Date()), "DTSTART:" + calFmt(s), "DTEND:" + calFmt(e), "SUMMARY:" + z(b.service + " · " + (p.company || p.name)), "LOCATION:" + z(p.address || ""), "DESCRIPTION:" + z("Código " + b.code), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  }
  function mineHTML(m) {
    var d = new Date(m.start), past = d.getTime() < Date.now();
    if (B.cancelled) return '<div class="ok"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></div><div class="bh"><h3>Cita cancelada</h3></div><p class="dim">Si ya la habías enviado, avisa para liberar el horario.</p><div class="send"><button class="btn main" type="button" data-act="new">Nueva cita</button>' + (p.email ? '<a class="btn" href="mailto:' + esc(p.email) + "?subject=" + encodeURIComponent("Cancelación " + B.cancelled.code) + "&body=" + encodeURIComponent("Hola, cancelo mi cita " + B.cancelled.code + ". Gracias.") + '">' + ic("mail") + " Avisar por correo</a>" : "") + "</div>";
    var wa = waLink(msgText(m));
    var send = (wa ? '<a class="btn main" href="' + wa + '" target="_blank" rel="noopener">' + ic("whatsapp") + " Enviar por WhatsApp</a>" : "") +
      (p.email ? '<a class="btn' + (wa ? "" : " main") + '" href="mailto:' + esc(p.email) + "?subject=" + encodeURIComponent("Solicitud de cita " + m.code) + "&body=" + encodeURIComponent(msgText(m)) + '">' + ic("mail") + " Enviar por correo</a>" : "") +
      (!wa && p.phone ? '<a class="btn" href="' + telHref(p.phone) + '">' + ic("phone") + " Llamar</a>" : "");
    var ask = B.confirmCancel ? '<div class="mini"><span>¿Cancelar tu cita?</span><button class="link danger" type="button" data-act="cancel-yes">Sí, cancelar</button><button class="link" type="button" data-act="cancel-no">Mantenerla</button></div>' : '<div class="mini"><button class="link" type="button" data-act="resched">Reprogramar</button><button class="link danger" type="button" data-act="cancel">Cancelar cita</button></div>';
    return '<div class="ok"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div>' +
      '<div class="bh"><span class="mono">' + (B.just ? "Solicitud lista" : (past ? "Cita pasada" : "Cita agendada")) + '</span><h3>' + longDay(d) + " · " + hhmm(d) + '</h3></div><div class="code">' + esc(m.code) + "</div>" +
      '<dl class="sum"><div><dt class="mono">Servicio</dt><dd>' + esc(m.service) + ' <span class="dim">· ' + m.duration + ' min</span></dd></div><div><dt class="mono">A nombre de</dt><dd>' + esc(m.name) + "</dd></div></dl>" +
      (B.just ? '<p class="dim" style="margin-top:16px;font-size:14px">Envíala para que quede confirmada. Se guarda también en este dispositivo.</p>' : "") +
      '<div class="send">' + send + '</div><div class="send"><a class="btn sm" href="' + gcal(m) + '" target="_blank" rel="noopener">' + ic("calendar") + ' Google Calendar</a><button class="btn sm" type="button" data-act="ics">' + ic("download") + " Apple / Outlook (.ics)</button></div>" + ask;
  }
  function bookSwap() { var b = $("#p-cita"); renderBook(); $$(".rv", b).forEach(function (e) { e.style.animation = "none"; }); var bb = $("#bookBody"); if (bb) bb.classList.add("swap"); }
  function onForm(e) {
    e.preventDefault();
    var f = e.target, v = { name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), note: f.note.value.trim() }, err = "";
    if (v.name.length < 2) err = "Escribe tu nombre."; else if (digits(v.phone).length < 8) err = "Revisa tu teléfono: mínimo 8 dígitos."; else if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) err = "Ese correo no parece válido.";
    B.form = v;
    if (err) { $("#err").textContent = err; return; }
    store("tarjetas:yo", { name: v.name, phone: v.phone, email: v.email });
    B.step = 4; bookSwap();
  }
  function bookAct(a, v) {
    if (a === "svc") { B.svc = v; B.when = null; B.step = 2; bookSwap(); }
    else if (a === "day") { B.dayKey = v; if (B.when && ymd(B.when) !== v) B.when = null; renderBook(); }
    else if (a === "time") { B.when = new Date(+v); setTimeout(function () { B.step = Math.max(B.step, 3); if (!B.form) B.form = me(); bookSwap(); }, 240); $$(".time").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.v === v); }); }
    else if (a === "next") { B.step = 3; if (!B.form) B.form = me(); bookSwap(); }
    else if (a === "back") { B.step = Math.max(1, B.step - 1); bookSwap(); }
    else if (a === "step") { B.step = +v; bookSwap(); }
    else if (a === "confirm") {
      var old = mine(), f = B.form, s = svc(), A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", c = "";
      for (var i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)];
      var b = { code: (old && B.editing) ? old.code : inits(p).toUpperCase().slice(0, 2) + "-" + c, svcId: s.id, service: s.name, duration: s.duration, start: B.when.getTime(), name: f.name, phone: f.phone, email: f.email, note: f.note };
      store("tarjetas:cita:" + p.slug, b); B.editing = false; B.just = true; B.cancelled = null; bookSwap(); window.scrollTo(0, 0);
    }
    else if (a === "resched") { var m = mine(); B = { step: 2, editing: true, svc: m.svcId, form: { name: m.name, phone: m.phone, email: m.email, note: m.note } }; bookSwap(); }
    else if (a === "cancel") { B.confirmCancel = true; renderBook(); }
    else if (a === "cancel-no") { B.confirmCancel = false; renderBook(); }
    else if (a === "cancel-yes") { var o = mine(); store("tarjetas:cita:" + p.slug, null); B = { step: 1, cancelled: o }; renderBookCancelled(o); }
    else if (a === "new") { B = { step: 1, form: me() }; bookSwap(); }
    else if (a === "ics") { download("cita-" + mine().code + ".ics", ics(mine()), "text/calendar;charset=utf-8"); toast("Evento descargado"); }
  }
  function renderBookCancelled(o) {
    $("#p-cita").innerHTML = '<div class="book"><div><div class="eyebrow mono">Cita · ' + esc(p.company || p.name) + '</div><h2 class="h2">Hasta<br><em>pronto.</em></h2></div><div class="book-r glass swap" id="bookBody">' + mineHTML(o) + "</div></div>";
  }

  /* ---------- 4 · tarjeta ---------- */
  function renderContact() {
    $("#p-contacto").innerHTML = '<div class="ctc"><div class="rv" style="--d:1"><div class="cardwrap" id="cw"><div class="card" id="card"><div class="card-in">' + cardFaces() + '</div></div></div>' +
      '<div class="card-ctl"><button class="btn sm" type="button" data-act="flip">' + ic("flip") + ' Girar tarjeta</button><button class="btn sm" type="button" data-act="qrsvg">' + ic("download") + " Descargar QR</button>" + '</div></div>' +
      '<div class="rv" style="--d:2"><h2 class="c-h">Todo en<br>un toque.</h2><div class="stabs" role="tablist"><button type="button" role="tab" data-st="contacto" aria-selected="true">Contacto</button><button type="button" role="tab" data-st="redes" aria-selected="false">Redes</button><button type="button" role="tab" data-st="empresa" aria-selected="false">Empresa</button></div><div id="stBody">' + stBody() + '</div>' +
      '<div class="save-row"><button class="btn main" type="button" data-act="save">' + ic("userplus") + ' Guardar en mis contactos</button><button class="btn" type="button" data-act="share">' + ic("share") + " Compartir tarjeta</button></div></div></div>";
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
    if (scroll !== false) window.scrollTo(0, 0);
    fit();
  }
  function go(t) { var h = "#/" + p.slug + (t === "inicio" ? "" : "/" + t); if (location.hash === h) show(t); else location.hash = h; }
  function route() {
    var parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean), slug = parts[0];
    if (!P[slug]) slug = CFG.default && P[CFG.default] ? CFG.default : Object.keys(P)[0];
    var t = TABS.some(function (x) { return x[0] === parts[1]; }) ? parts[1] : "inicio";
    if (!p || p.slug !== slug) mount(slug);
    show(t);
  }
  /* titular gigante: el tamaño más grande que cabe */
  function fit() {
    $$(".giant").forEach(function (h) {
      var box = h.parentElement; if (!box || !box.offsetWidth) return;
      var small = innerWidth <= 960, s = Math.min(small ? 96 : 230, innerHeight * (small ? .14 : .2), innerWidth * (small ? .2 : .17));
      h.style.setProperty("--fs", s + "px");
      for (var g = 0; g < 30 && h.scrollWidth > box.clientWidth + 1 && s > 30; g++) { s = Math.max(30, s * Math.min(.96, box.clientWidth / h.scrollWidth)); h.style.setProperty("--fs", s + "px"); }
    });
  }

  /* ---------- eventos ---------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-go],[data-tab],[data-act],[data-cv],[data-st],[data-copy]"); if (!el) return;
    if (el.dataset.copy != null && el.classList.contains("cp")) { e.preventDefault(); e.stopPropagation(); copy(el.dataset.copy, "Copiado"); return; }
    if (el.dataset.go) { go(el.dataset.go); return; }
    if (el.dataset.tab) { go(el.dataset.tab); return; }
    if (el.dataset.cv) { cvSel = el.dataset.cv; $$("[data-cv]").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.cv === cvSel); }); var cb = $("#cvBody"); cb.innerHTML = cvBody(); cb.classList.remove("swap"); void cb.offsetWidth; cb.classList.add("swap"); return; }
    if (el.dataset.st) { stSel = el.dataset.st; $$("[data-st]").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.st === stSel); }); var sb = $("#stBody"); sb.innerHTML = stBody(); sb.classList.remove("swap"); void sb.offsetWidth; sb.classList.add("swap"); return; }
    var a = el.dataset.act; if (!a) return;
    if (a === "save") saveContact();
    else if (a === "share") share();
    else if (a === "flip") $("#card").classList.toggle("flip");
    else if (a === "qrsvg") { download("qr-" + p.slug + ".svg", QR.svg(cardUrl(), { size: 1024, quiet: 4 }), "image/svg+xml"); toast("QR descargado"); }
    else bookAct(a, el.dataset.v);
  });
  document.addEventListener("keydown", function (e) {
    if (e.target.matches && e.target.matches("[data-copy]") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); copy(e.target.dataset.copy); return; }
    if (e.target.closest && e.target.closest("input,textarea,select")) return;
    var i = TABS.map(function (t) { return t[0]; }).indexOf(tab);
    if (e.key === "ArrowRight" && i < TABS.length - 1) go(TABS[i + 1][0]); else if (e.key === "ArrowLeft" && i > 0) go(TABS[i - 1][0]);
  });
  document.addEventListener("submit", function (e) { if (e.target.id === "cform") onForm(e); });
  document.addEventListener("click", function (e) { var c = e.target.closest("#card"); if (c && !e.target.closest("a,button")) c.classList.toggle("flip"); });

  /* profundidad: las piezas se mueven distinto con el puntero */
  var raf = 0;
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch" || raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      var x = (e.clientX / innerWidth - .5) * 2, y = (e.clientY / innerHeight - .5) * 2;
      if (tab === "inicio") $$("#p-inicio [data-z]").forEach(function (el) { var z = +el.dataset.z; el.style.translate = (-x * z).toFixed(1) + "px " + (-y * z).toFixed(1) + "px"; });
      if (tab === "contacto") { var cw = $("#card"); if (cw) { cw.style.setProperty("--ry", (x * 9).toFixed(1) + "deg"); cw.style.setProperty("--rx", (-y * 6).toFixed(1) + "deg"); } }
    });
  }, { passive: true });
  window.addEventListener("hashchange", route);
  var rz; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(fit, 80); });

  route();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.__tarjetas = { go: go, state: function () { return { p: p && p.slug, tab: tab, B: B }; } };
})();
