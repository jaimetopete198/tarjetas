/* Vista interna del doctor. Solo diseño: los pacientes son de ejemplo y ningún botón guarda nada de verdad.
   Alcance: la agenda solo agenda. Sin estados «por confirmar», sin notas clínicas ni seguimiento del paciente.
   «Cambiar hora» mueve el evento (aquí solo en pantalla) y deja listo el aviso por WhatsApp, que manda el doctor. */
(function () {
  "use strict";
  var TZ = "America/Mexico_City";
  var SLOTS = { 1: [9, 10, 11, 12, 13, 16, 17], 2: [9, 10, 11, 12, 13, 16, 17], 3: [9, 10, 11, 12, 13, 16, 17], 4: [9, 10, 11, 12, 13, 16, 17], 5: [9, 10, 11, 12, 13, 16, 17], 6: [9, 10, 11, 12, 13] };
  var SV = { lim: "Limpieza y valoración", blq: "Blanqueamiento", imp: "Implante dental", cir: "Cirugía oral y extracción" };
  /* [paciente, servicio, celular] */
  var PX = [
    ["Mariana Ruiz", "lim", "33 1204 5567"],
    ["Carlos Méndez", "imp", "33 2208 1943"],
    ["Sofía Morales", "blq", "33 3412 7788"],
    ["Luis Herrera", "lim", "33 1890 4421"],
    ["Daniela Ponce", "lim", "33 4455 9012"],
    ["Jorge Salas", "cir", "33 7712 3350"],
    ["Pablo Ortega", "lim", "33 6098 2214"],
    ["Regina Castro", "blq", "33 5521 8876"],
    ["Emilio Navarro", "imp", "33 9034 1127"],
    ["Valeria Ibarra", "lim", "33 2763 4590"],
    ["Héctor Lozano", "cir", "33 8150 6603"]
  ];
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

  /* cambios hechos en esta pantalla: "día-hora" → null (quedó libre) o el paciente que ahora ocupa ese hueco */
  var over = {};
  function key(a) { return a.day.off + "-" + a.h; }

  /* agenda de ejemplo: hoy casi llena, los días siguientes cada vez con más huecos.
     «fresh» = cita que el paciente agendó solo desde la tarjeta en las últimas horas. */
  var FREE = [[13], [11, 17], [10, 13, 17], [9, 12, 16], [11, 13, 16, 17], [12, 13], [9, 11, 17], [10, 12, 16]];
  function appts(d) {
    var list = SLOTS[d.wd] || [], free = FREE[d.off % FREE.length];
    return list.map(function (h, i) {
      var o = over[d.off + "-" + h];
      if (o === null) return { h: h, free: true, day: d };
      if (o) return { h: h, name: o.name, sv: o.sv, tel: o.tel, day: d };
      if (free.indexOf(h) > -1) return { h: h, free: true, day: d };
      var x = PX[(d.off * 5 + i) % PX.length];
      return { h: h, name: x[0], sv: SV[x[1]], tel: x[2], fresh: d.off <= 2 && (d.off * 5 + i) % 4 === 1, day: d };
    });
  }
  function busy(d) { return appts(d).filter(function (a) { return !a.free; }); }
  /* avance que marca el doctor con un botón: 1 = ya llegó (en sala), 2 = terminada. Manda sobre la hora. */
  var prog = {}, STEP = ["Ya llegó", "Terminar cita"], SAID = ["", "Paciente en sala", "Cita terminada"];
  function lvl(a) { return prog[key(a)] || 0; }
  function state(a) {
    var p = lvl(a);
    if (p) return p === 1 ? "wait" : "done";
    if (a.day.off !== 0) return "";
    if (MIN >= a.h * 60 + 60) return "done";
    return MIN >= a.h * 60 ? "now" : "";
  }

  var week = [];
  for (var i = 0; week.length < 6; i++) if (SLOTS[day(i).wd]) week.push(day(i));
  var today = day(0), tomorrow = day(1), view = "hoy", picked = null, open = null, showDone = false;
  var moving = null, moved = null; /* la cita que se está cambiando y el aviso al terminar */

  function find(id) {
    var q = id.split("-"), d = day(+q[0]);
    return appts(d).filter(function (a) { return a.h === +q[1]; })[0];
  }
  /* lo que sigue: la cita en curso o la próxima, aunque sea otro día */
  function upcoming() {
    for (var i = 0; i < week.length; i++) {
      var l = busy(week[i]).filter(function (a) { return state(a) !== "done"; });
      if (l.length) return l[0];
    }
  }
  function dayName(d) { return d.off === 0 ? "Hoy" : d.off === 1 ? "Mañana" : cap(fmt(d, { weekday: "long" })); }
  function until(a) {
    if (lvl(a) === 1) return "en sala";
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
    $("#next").innerHTML = !a ? "" : '<article class="next"><span class="k">' + (state(a) === "now" ? "Ahora" : state(a) === "wait" ? "Ya llegó" : "Siguiente") + '</span><div class="when"><b>' + hh(a.h) + "</b><span>" + until(a) + "</span></div><h2>" + a.name + "</h2><p>" + a.sv + ' · 60 min</p><p class="note">' + a.tel + (a.fresh ? " · agendó desde tu tarjeta" : "") + '</p><div class="acts"><button type="button" class="go" data-adv="' + key(a) + '">' + STEP[lvl(a)] + "</button>" + (lvl(a) ? "" : '<button type="button" class="alt" data-mv="' + key(a) + '">Cambiar hora</button>') + ico("wa", "WhatsApp") + ico("tel", "Llamar") + "</div></article>";
    todo();
  }
  /* novedades: lo que cambió solo en la agenda, sin pedirte nada */
  function todo() {
    var items = [], fresh = [];
    week.slice(0, 3).forEach(function (d) { fresh = fresh.concat(busy(d).filter(function (a) { return a.fresh && state(a) !== "done"; })); });
    if (fresh.length) items.push([1, fresh.length === 1 ? "1 cita nueva desde tu tarjeta" : fresh.length + " citas nuevas desde tu tarjeta", fresh.map(function (a) { return a.name.split(" ")[0]; }).filter(function (n, i, all) { return all.indexOf(n) === i; }).join(", ") + " · ya están en tu calendario", "Ver", fresh[0].day.off]);
    var gap = appts(tomorrow).filter(function (a) { return a.free; })[0];
    if (gap) items.push([0, "Hueco libre mañana a las " + hh(gap.h), "Se llena solo con la siguiente cita", "Ver", 1]);
    $("#sheet").hidden = !items.length;
    $("#count").textContent = items.length;
    $("#todo").innerHTML = items.map(function (t) {
      return '<button type="button" class="' + (t[0] ? "p1" : "") + '" data-go="' + t[4] + '"><i></i><span><b>' + t[1] + "</b><small>" + t[2] + "</small></span><em>" + t[3] + "</em></button>";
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
      if (!showDone) l = l.filter(function (a) { return a.free ? MIN < a.h * 60 + 60 : state(a) !== "done"; });
    }
    l.forEach(function (a, i) {
      if (prev && a.h - prev > 1) out += '<div class="break">Comida ' + hh(prev + 1) + " a " + hh(a.h) + "</div>";
      prev = a.h;
      var cls = a.free ? "free" : [state(a), a.fresh ? "new" : ""].join(" "), id = key(a);
      out += '<button type="button" class="row ' + cls + '" style="--i:' + i + '" data-id="' + id + '"' + (a.free ? "" : ' aria-expanded="' + (open === id) + '"') + "><time>" + hh(a.h) + '</time><span class="rail"><i></i></span>' +
        (a.free ? '<span class="who"><b>Libre</b></span><span class="tag">Se llena solo</span>' :
          '<span class="who"><b>' + a.name + "</b><small>" + a.sv + '</small></span><span class="tag">' + (state(a) === "done" ? "Atendida" : state(a) === "now" ? "En consulta" : state(a) === "wait" ? "En sala" : a.fresh ? "Nueva" : "") + "</span>") + "</button>";
      if (!a.free && open === id) out += '<div class="row" style="--i:0;min-height:0"><div class="more"><p>' + a.tel + (a.fresh ? " · agendó desde tu tarjeta" : "") + '</p><button type="button" data-demo="WhatsApp">WhatsApp</button><button type="button" data-demo="Llamar">Llamar</button><button type="button" data-adv="' + id + '">' + (lvl(a) < 2 ? STEP[lvl(a)] : "Atendida") + "</button>" + (lvl(a) || state(a) === "done" ? "" : '<button type="button" data-mv="' + id + '">Cambiar hora</button>') + "</div></div>";
    });
    return out;
  }
  function weekHTML() {
    var total = 0, rows = week.map(function (d, i) {
      var l = appts(d), n = busy(d).length;
      total += n;
      return '<button type="button" class="wk" style="--i:' + i + '" data-off="' + d.off + '" aria-label="' + dayName(d) + ": " + n + ' citas"><span class="d"><small>' + DIAS[d.wd] + "</small><b>" + d.n + '</b></span><span class="bars">' +
        l.map(function (a) { return '<i class="' + (a.free ? "" : state(a) === "done" ? "done" : a.fresh ? "new" : "on") + '" title="' + hh(a.h) + (a.free ? " libre" : " " + a.name) + '"></i>'; }).join("") +
        '</span><span class="n"><b>' + n + "</b>" + (n === 1 ? "cita" : "citas") + "</span></button>";
    }).join("");
    return '<div class="vh"><span><b>Próximos seis días</b></span><span>' + total + " citas agendadas</span></div>" + rows;
  }

  /* cambiar hora: los huecos libres de la semana, de uno en uno; al elegir, el evento se mueve y queda listo el aviso */
  function moveHTML() {
    var a = moving, out = '<div class="vh"><span><b>Cambiar hora de ' + a.name + '</b></span><button type="button" class="lk" data-cancel>Cancelar</button></div>' +
      '<p class="mvnow">Ahora: ' + dayName(a.day).toLowerCase() + " a las " + hh(a.h) + " · " + a.sv + "</p>", any = false;
    week.forEach(function (d) {
      var free = appts(d).filter(function (x) { return x.free && (d.off !== 0 || MIN < x.h * 60); });
      if (!free.length) return;
      any = true;
      out += '<div class="mvd"><b>' + dayName(d) + " <small>" + fmt(d, { day: "numeric", month: "short" }).replace(".", "") + '</small></b><div class="pills">' +
        free.map(function (x) { return '<button type="button" class="pill" data-pick="' + key(x) + '">' + hh(x.h) + "</button>"; }).join("") + "</div></div>";
    });
    return any ? out : out + '<p class="rest">No hay huecos libres en los próximos días.</p>';
  }
  function movedHTML() {
    var m = moved, from = dayName(day(m.from.off)).toLowerCase() + " a las " + hh(m.from.h), to = dayName(day(m.to.off)).toLowerCase() + " a las " + hh(m.to.h);
    var msg = "Hola " + m.name.split(" ")[0] + ", soy el Dr. Martin Alexei.\nNecesito mover tu cita de " + from + " a " + to + ".\n¿Te funciona? Si no, dime qué otro horario te acomoda.";
    return '<div class="vh"><span><b>Cita movida</b></span></div><p class="mvnow"><b>' + m.name + "</b> pasó de " + from + " a <b>" + to + "</b>. El evento ya cambió en tu Google Calendar y el hueco anterior quedó libre.</p>" +
      '<p class="mvnow ask">Avísale por WhatsApp con este mensaje:</p><p class="msg">' + msg + '</p><div class="mvacts"><button type="button" class="go2" data-demo="Abrir WhatsApp con el aviso">Avisar por WhatsApp</button><button type="button" class="lk" data-done>Listo</button></div>';
  }
  function draw() {
    var tab = (picked !== null || moving || moved) ? "" : view;
    Array.prototype.forEach.call(document.querySelectorAll("#tabs button"), function (b) { b.setAttribute("aria-selected", b.dataset.v === tab); });
    $("#view").innerHTML = moving ? moveHTML() : moved ? movedHTML() : picked !== null ? dayHTML(day(picked)) : view === "semana" ? weekHTML() : dayHTML(view === "hoy" ? today : tomorrow);
  }
  function leave() { moving = null; moved = null; open = null; }

  var tt;
  function toast(t) { var el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(tt); tt = setTimeout(function () { el.classList.remove("on"); }, 1800); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("#tabs button, .wk, .row[data-id], [data-fold], [data-adv], [data-mv], [data-pick], [data-cancel], [data-done], [data-go], [data-demo]");
    if (!t) return;
    if (t.hasAttribute("data-fold")) { showDone = !showDone; draw(); }
    else if (t.dataset.adv) { var ak = t.dataset.adv, n = Math.min(2, (prog[ak] || 0) + 1); prog[ak] = n; open = null; head(); draw(); toast(SAID[n]); }
    else if (t.dataset.mv) { moving = find(t.dataset.mv); moved = null; open = null; draw(); $("#tabs").scrollIntoView({ block: "start" }); }
    else if (t.dataset.pick) {
      var q = t.dataset.pick.split("-"), a = moving;
      over[key(a)] = null; over[t.dataset.pick] = { name: a.name, sv: a.sv, tel: a.tel };
      moved = { name: a.name, from: { off: a.day.off, h: a.h }, to: { off: +q[0], h: +q[1] } }; moving = null;
      head(); draw();
    }
    else if (t.hasAttribute("data-cancel") || t.hasAttribute("data-done")) { leave(); draw(); }
    else if (t.dataset.go !== undefined) { var g = +t.dataset.go; sheet(false); leave(); picked = null; if (g === 0) view = "hoy"; else if (g === 1) view = "manana"; else picked = g; draw(); }
    else if (t.dataset.v) { view = t.dataset.v; picked = null; leave(); draw(); }
    else if (t.dataset.off !== undefined) { var o = +t.dataset.off; leave(); picked = null; if (o === 0) view = "hoy"; else if (o === 1) view = "manana"; else picked = o; draw(); }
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
