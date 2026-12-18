/* Vista del cliente. Solo diseño: las citas y los demás profesionales son de ejemplo y ningún botón guarda nada. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };

  /* La de Martin es real y abre su página (url). Las demás son inventadas y todavía no tienen perfil.
     El orden importa: la última queda al frente, completa. */
  var CARDS = [
    { id: "camila", cls: "ivory", name: "Dra. Camila Torres", tag: "Dermatología", sub: "Cuidado de la piel", city: "Guadalajara, Jal.", ini: "CT" },
    { id: "andres", cls: "slate", name: "Lic. Andrés Robledo", tag: "Nutrición", sub: "Nutrición clínica", city: "Zapopan, Jal.", ini: "AR" },
    { id: "paulina", cls: "sage", name: "Dra. Paulina Arce", tag: "Fisioterapia", sub: "Rehabilitación física", city: "Guadalajara, Jal.", ini: "PA" },
    { id: "martin", cls: "black", name: "Dr. Martin Alexei", tag: "Dentista", sub: "Estética y rehabilitación oral", city: "Guadalajara, Jal.", photo: "assets/doctor.jpg", logo: "assets/logo.svg", url: "./#/martinalexei" }
  ];
  /* [días desde hoy, hora, con quién, servicio]. Toda cita nace confirmada; para moverla o cancelarla se escribe por WhatsApp al consultorio. */
  var CITAS = [
    [1, "10:00", "martin", "Limpieza y valoración"],
    [6, "17:00", "camila", "Valoración de piel"],
    [13, "09:00", "andres", "Primera consulta"]
  ];
  function card(id) { return CARDS.filter(function (c) { return c.id === id; })[0]; }

  var p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", year: "numeric", month: "numeric", day: "numeric" })
    .formatToParts(new Date()).forEach(function (x) { p[x.type] = +x.value; });
  function day(off) {
    var d = new Date(Date.UTC(p.year, p.month - 1, p.day + off, 12));
    if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1); /* en domingo no hay citas */
    return d;
  }
  function fmt(d, o) { o.timeZone = "UTC"; return d.toLocaleDateString("es-MX", o); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  var open = null;

  var IC = {
    map: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'
  };
  function ico(k, label) { return '<button type="button" class="ico" data-demo="' + label + '" aria-label="' + label + '" title="' + label + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + "</svg></button>"; }

  function citas() {
    var a = CITAS[0], c = card(a[2]), d = day(a[0]);
    $("#date").textContent = cap(fmt(day(0), { weekday: "long", day: "numeric", month: "long" }));
    $("#sum").innerHTML = "Tienes <b>" + CITAS.length + " citas agendadas</b>.";
    $("#next").innerHTML = '<article class="next"><span class="k">Tu próxima cita</span><div class="when"><b>' + a[1] + "</b><span>" + (a[0] === 1 ? "mañana" : "en " + a[0] + " días") + "</span></div><h2>" + c.name + "</h2><p>" + a[3] + "</p><p class=\"note\">" + cap(fmt(d, { weekday: "long", day: "numeric", month: "long" })) + " · " + c.city + '</p><div class="acts"><button type="button" class="go" data-demo="Abre WhatsApp con tu cita">Cambiar o cancelar</button>' + ico("map", "Cómo llegar") + ico("tel", "Llamar") + "</div></article>";
  }
  function list() {
    $("#list").innerHTML = '<span class="k">Después</span>' + CITAS.slice(1).map(function (a, i) {
      var c = card(a[2]), d = day(a[0]);
      return '<button type="button" class="ap" data-ap="' + i + '" aria-expanded="' + (open === i) + '"><span class="d"><small>' + fmt(d, { month: "short" }).replace(".", "") + "</small><b>" + d.getUTCDate() + '</b></span><span class="who"><b>' + c.name + "</b><small>" + a[3] + " · " + a[1] + '</small></span><span class="tag">' + (open === i ? "−" : "+") + "</span></button>" +
        (open === i ? '<div class="ap-more"><button type="button" data-demo="Cómo llegar">Cómo llegar</button><button type="button" data-demo="Abre WhatsApp con tu cita">Cambiar o cancelar</button></div>' : "");
    }).join("");
  }
  function wallet() {
    $("#wallet").innerHTML = CARDS.map(function (c, i) {
      return '<button type="button" class="card ' + c.cls + '" style="--i:' + i + '" data-card="' + c.id + '" aria-label="' + c.name + ", " + c.tag + '"><span class="hd"><b>' + c.name + "</b><small>" + c.tag + "</small></span>" +
        (c.logo ? '<img class="brand" src="' + c.logo + '" alt="">' : "") +
        '<span class="ft"><p><strong>' + c.sub + "</strong>" + c.city + "</p>" +
        (c.photo ? '<img class="pic" src="' + c.photo + '" alt="">' : '<span class="pic">' + c.ini + "</span>") + "</span></button>";
    }).join("");
  }

  var tt, going;
  function toast(t) { var el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(tt); tt = setTimeout(function () { el.classList.remove("on"); }, 1900); }
  function settle() { going = false; $("#wallet").classList.remove("going"); Array.prototype.forEach.call(document.querySelectorAll(".card"), function (x) { x.classList.remove("sel"); x.blur(); }); }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-card], [data-ap], [data-demo]");
    if (!t) return;
    if (t.dataset.card) {
      if (going) return;
      var c = card(t.dataset.card);
      going = true;
      $("#wallet").classList.add("going");
      t.classList.add("sel");
      setTimeout(function () {
        if (c.url) location.href = c.url;
        else { toast("Perfil de ejemplo: todavía no tiene página"); setTimeout(settle, 700); }
      }, 420);
    }
    else if (t.dataset.ap !== undefined) { var i = +t.dataset.ap; open = open === i ? null : i; list(); }
    else toast(t.dataset.demo + ": vista de muestra, aún sin conectar");
  });
  /* al regresar con «atrás», la wallet vuelve a su lugar */
  window.addEventListener("pageshow", settle);

  citas();
  list();
  wallet();
})();
