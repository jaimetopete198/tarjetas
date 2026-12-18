/* Vista interna del doctor. Solo diseño: los pacientes son de ejemplo y ningún botón guarda nada. */
(function () {
  "use strict";
  var TZ = "America/Mexico_City";
  var SLOTS = { 1: [9, 10, 11, 12, 13, 16, 17], 2: [9, 10, 11, 12, 13, 16, 17], 3: [9, 10, 11, 12, 13, 16, 17], 4: [9, 10, 11, 12, 13, 16, 17], 5: [9, 10, 11, 12, 13, 16, 17], 6: [9, 10, 11, 12, 13] };
  var SV = { lim: "Limpieza y valoración", blq: "Blanqueamiento", imp: "Implante dental", cir: "Cirugía oral y extracción", urg: "Urgencia: dolor agudo", rev: "Revisión de seguimiento" };
  /* [paciente, servicio, estado, nota para prepararse] */
  var PX = [
    ["Mariana Ruiz", "lim", "ok", "Sensibilidad en molares inferiores."],
    ["Carlos Méndez", "imp", "ok", "Segunda fase. Revisar radiografía."],
    ["Sofía Morales", "blq", "ask", "Quiere dos tonos más claro."],
    ["Luis Herrera", "rev", "ok", "Retirar puntos."],
    ["Daniela Ponce", "lim", "new", "Primera visita. Llega 10 minutos antes."],
    ["Jorge Salas", "cir", "ok", "Extracción de tercer molar. Alergia a penicilina."],
    ["Pablo Ortega", "lim", "ok", "Control cada seis meses."],
    ["Regina Castro", "blq", "ok", "Sesión 2 de 2."],
    ["Emilio Navarro", "imp", "new", "Valoración para implante. Primera visita."],
    ["Valeria Ibarra", "rev", "ask", "Revisión de resina."],
    ["Héctor Lozano", "cir", "ok", "Traer estudios."]
  ];
  var URG = ["Ana Lucía Vega", "urg", "urg", "Dolor desde anoche. Acomodada en el primer hueco."];
  var DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  var $ = function (s) { return document.querySelector(s); };

  function nowMX() {
    var o = {};
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" })
      .formatToParts(new Date()).forEach(function (p) { o[p.type] = +p.value; });
    return o;
  }
  var N = nowMX(), MIN = N.hour * 60 + N.minute;
  function day(off) {
    var d = new Date(Date.UTC(N.year, N.month - 1, N.day + off, 12));
    return { off: off, date: d, wd: d.getUTCDay(), n: d.getUTCDate() };
  }
  function fmt(d, o) { o.timeZone = "UTC"; return d.date.toLocaleDateString("es-MX", o); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function hh(h) { return (h < 10 ? "0" : "") + h + ":00"; }

  /* agenda de ejemplo: hoy casi llena con una urgencia, los días siguientes cada vez con más huecos */
  var FREE = [[13], [11, 17], [10, 13, 17], [9, 12, 16], [11, 13, 16, 17], [12, 13], [9, 11, 17], [10, 12, 16]];
  function appts(d) {
    var list = SLOTS[d.wd] || [], free = FREE[d.off % FREE.length];
    return list.map(function (h, i) {
      if (free.indexOf(h) > -1) return { h: h, free: true, day: d };
      var x = d.off === 0 && h === 16 ? URG : PX[(d.off * 5 + i) % PX.length]; /* a las 16:00 de hoy, la urgencia */
      return { h: h, name: x[0], sv: SV[x[1]], st: x[2], note: x[3], day: d };
    });
  }
  function busy(d) { return appts(d).filter(function (a) { return !a.free; }); }
  function state(a) {
    if (a.day.off !== 0) return "";
    if (MIN >= a.h * 60 + 60) return "done";
    return MIN >= a.h * 60 ? "now" : "";
  }
  var TAG = { ok: "Confirmada", ask: "Sin confirmar", new: "Primera visita", urg: "Urgencia" };

  var week = [];
  for (var i = 0; week.length < 6; i++) if (SLOTS[day(i).wd]) week.push(day(i));
  var today = day(0), tomorrow = day(1), view = "hoy", picked = null, open = null, showDone = false;

  /* lo que sigue: la cita en curso o la próxima, aunque sea otro día */
  function upcoming() {
    for (var i = 0; i < week.length; i++) {
      var l = busy(week[i]).filter(function (a) { return state(a) !== "done"; });
      if (l.length) return l[0];
    }
  }
  function dayName(d) { return d.off === 0 ? "Hoy" : d.off === 1 ? "Mañana" : cap(fmt(d, { weekday: "long" })); }
  function until(a) {
    if (a.day.off !== 0) return dayName(a.day).toLowerCase();
    var m = a.h * 60 - MIN;
    if (m <= 0) return "en consulta";
    return m < 60 ? "en " + m + " min" : "en " + Math.floor(m / 60) + " h " + (m % 60 ? (m % 60) + " min" : "");
  }
  var IC = {
    wa: '<path d="M20 11.5a8 8 0 0 1-11.7 7L4 20l1.5-4.2A8 8 0 1 1 20 11.5z"/>',
    tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'
  };
  function ico(k, label) { return '<button type="button" class="ico" data-demo="' + label + '" aria-label="' + label + '" title="' + label + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + "</svg></button>"; }

  function head() {
    var h = N.hour, l = busy(today), left = l.filter(function (a) { return state(a) !== "done"; }).length;
    var gaps = appts(today).filter(function (a) { return a.free && MIN < a.h * 60; }).length;
    $("#date").textContent = cap(fmt(today, { weekday: "long", day: "numeric", month: "long" }));
    $("#hello").innerHTML = (h < 12 ? "Buenos días," : h < 19 ? "Buenas tardes," : "Buenas noches,") + "<span>Martin.</span>";
    $("#sum").innerHTML = !l.length ? "Hoy no tienes consultas." : !left ? "Terminaste tus <b>" + l.length + " citas</b> de hoy." :
      "Te quedan <b>" + left + " de " + l.length + " citas</b>" + (gaps ? " y <b>" + gaps + (gaps === 1 ? " hueco libre" : " huecos libres") + "</b>." : ".");
    var a = upcoming();
    $("#next").innerHTML = !a ? "" : '<article class="next"><span class="k">' + (state(a) === "now" ? "Ahora" : "Siguiente") + '</span><div class="when"><b>' + hh(a.h) + "</b><span>" + until(a) + "</span></div><h2>" + a.name + "</h2><p>" + a.sv + ' · 60 min</p><p class="note">' + a.note + '</p><div class="acts"><button type="button" class="go" data-demo="Paciente en consulta">Ya llegó</button>' + ico("wa", "WhatsApp") + ico("tel", "Llamar") + "</div></article>";
    todo();
  }
  function todo() {
    var items = [];
    var urg = busy(today).filter(function (a) { return a.st === "urg" && state(a) !== "done"; })[0];
    if (urg) items.push([1, "Urgencia asignada a las " + hh(urg.h), urg.name + " · acomodada sola", "Ver"]);
    var ask = [];
    week.slice(0, 2).forEach(function (d) { ask = ask.concat(busy(d).filter(function (a) { return a.st === "ask" && state(a) !== "done"; })); });
    if (ask.length) items.push([1, ask.length === 1 ? "1 cita sin confirmar" : ask.length + " citas sin confirmar", ask.map(function (a) { return a.name.split(" ")[0]; }).join(", "), "Recordar"]);
    var nw = busy(tomorrow).filter(function (a) { return a.st === "new"; })[0];
    if (nw) items.push([0, "Primera visita mañana", nw.name + " · preparar su historial", "Abrir"]);
    var gap = appts(tomorrow).filter(function (a) { return a.free; })[0];
    if (gap) items.push([0, "Hueco libre mañana a las " + hh(gap.h), "Se llena solo con la siguiente solicitud", "Bloquear"]);
    $("#sheet").hidden = !items.length;
    $("#count").textContent = items.length;
    $("#todo").innerHTML = items.map(function (t) {
      return '<button type="button" class="' + (t[0] ? "p1" : "") + '" data-demo="' + t[3] + '"><i></i><span><b>' + t[1] + "</b><small>" + t[2] + "</small></span><em>" + t[3] + "</em></button>";
    }).join("");
  }

  function dayHTML(d) {
    var l = appts(d), n = busy(d).length, out = "", prev = 0;
    if (!l.length) return '<p class="rest">' + cap(fmt(d, { weekday: "long" })) + ": día de descanso.</p>";
    out = '<div class="vh"><span><b>' + cap(fmt(d, { weekday: "long", day: "numeric", month: "long" })) + "</b></span><span>" + n + " de " + l.length + " horas ocupadas</span></div>";
    /* lo ya atendido se junta en un renglón para que lo pendiente quede arriba */
    var done = l.filter(function (a) { return !a.free && state(a) === "done"; }).length;
    if (done) {
      out += '<button type="button" class="fold" data-fold aria-expanded="' + showDone + '"><span>' + done + (done === 1 ? " atendida" : " atendidas") + "</span><em>" + (showDone ? "Ocultar" : "Ver") + "</em></button>";
      if (!showDone) l = l.filter(function (a) { return MIN < a.h * 60 + 60; });
    }
    l.forEach(function (a, i) {
      if (prev && a.h - prev > 1) out += '<div class="break">Comida ' + hh(prev + 1) + " a " + hh(a.h) + "</div>";
      prev = a.h;
      var cls = a.free ? "free" : [state(a), a.st === "urg" ? "urg" : ""].join(" "), id = d.off + "-" + a.h;
      out += '<button type="button" class="row ' + cls + '" style="--i:' + i + '" data-id="' + id + '"' + (a.free ? "" : ' aria-expanded="' + (open === id) + '"') + "><time>" + hh(a.h) + '</time><span class="rail"><i></i></span>' +
        (a.free ? '<span class="who"><b>Libre</b></span><span class="tag">Se llena solo</span>' :
          '<span class="who"><b>' + a.name + "</b><small>" + a.sv + '</small></span><span class="tag">' + (state(a) === "done" ? "Atendida" : state(a) === "now" ? "En consulta" : TAG[a.st]) + "</span>") + "</button>";
      if (!a.free && open === id) out += '<div class="row" style="--i:0;min-height:0"><div class="more"><p>' + a.note + '</p><button type="button" data-demo="WhatsApp">WhatsApp</button><button type="button" data-demo="Llamar">Llamar</button><button type="button" data-demo="Cambiar hora">Cambiar hora</button><button type="button" data-demo="Terminada">Marcar terminada</button></div></div>';
    });
    return out;
  }
  function weekHTML() {
    var total = 0, rows = week.map(function (d, i) {
      var l = appts(d), n = busy(d).length;
      total += n;
      return '<button type="button" class="wk" style="--i:' + i + '" data-off="' + d.off + '" aria-label="' + dayName(d) + ": " + n + ' citas"><span class="d"><small>' + DIAS[d.wd] + "</small><b>" + d.n + '</b></span><span class="bars">' +
        l.map(function (a) { return '<i class="' + (a.free ? "" : state(a) === "done" ? "done" : a.st === "urg" ? "urg" : "on") + '" title="' + hh(a.h) + (a.free ? " libre" : " " + a.name) + '"></i>'; }).join("") +
        '</span><span class="n"><b>' + n + "</b>" + (n === 1 ? "cita" : "citas") + "</span></button>";
    }).join("");
    return '<div class="vh"><span><b>Próximos seis días</b></span><span>' + total + " citas asignadas</span></div>" + rows;
  }
  function draw() {
    var tab = picked !== null ? "" : view;
    Array.prototype.forEach.call(document.querySelectorAll("#tabs button"), function (b) { b.setAttribute("aria-selected", b.dataset.v === tab); });
    $("#view").innerHTML = picked !== null ? dayHTML(day(picked)) : view === "semana" ? weekHTML() : dayHTML(view === "hoy" ? today : tomorrow);
  }

  var tt;
  function toast(t) { var el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(tt); tt = setTimeout(function () { el.classList.remove("on"); }, 1800); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("#tabs button, .wk, .row[data-id], [data-fold], [data-demo]");
    if (!t) return;
    if (t.hasAttribute("data-fold")) { showDone = !showDone; draw(); }
    else if (t.dataset.v) { view = t.dataset.v; picked = null; open = null; draw(); }
    else if (t.dataset.off !== undefined) { var o = +t.dataset.off; open = null; picked = null; if (o === 0) view = "hoy"; else if (o === 1) view = "manana"; else picked = o; draw(); }
    else if (t.dataset.id) { if (!t.classList.contains("free")) { open = open === t.dataset.id ? null : t.dataset.id; draw(); } }
    else toast(t.dataset.demo + ": vista de muestra, aún sin conectar");
  });

  /* la pestaña de abajo: se abre al tocarla y se cierra al tocar fuera, deslizar hacia abajo o con Esc */
  function sheet(on) {
    $("#sheet").classList.toggle("on", on);
    $("#shade").classList.toggle("on", on);
    $("#sheetBtn").setAttribute("aria-expanded", on);
    $("#todo").inert = !on;
  }
  function isOpen() { return $("#sheet").classList.contains("on"); }
  var y0 = null, swiped = false;
  $("#sheetBtn").addEventListener("click", function () { if (!swiped) sheet(!isOpen()); swiped = false; });
  $("#shade").addEventListener("click", function () { sheet(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") sheet(false); });
  $("#sheet").addEventListener("touchstart", function (e) { y0 = e.touches[0].clientY; swiped = false; }, { passive: true });
  $("#sheet").addEventListener("touchend", function (e) {
    if (y0 === null) return;
    var dy = e.changedTouches[0].clientY - y0; y0 = null;
    if (Math.abs(dy) > 45 && (dy < 0 ? !isOpen() : isOpen() && $("#todo").scrollTop <= 0)) { swiped = true; sheet(dy < 0); }
  }, { passive: true });

  head();
  draw();
})();
