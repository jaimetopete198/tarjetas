/* ============================================================
   PANEL DEL CONSULTORIO · #/<perfil>/panel
   Entra con su correo y contraseña (los crea en Supabase > Authentication).
   Ve las citas, confirma o cancela, y bloquea horarios (vacaciones, junta…).
   La base solo le muestra las citas de SU perfil.
   ============================================================ */
window.Panel = (function () {
  var T = window.Tiempo, N = window.Nube, el = null, p = null, u = null, S = null, timer = null, bound = false;
  function tz() { return p.tz || "America/Mexico_City"; }
  function iso(ms) { return new Date(ms).toISOString(); }
  function q(s) { return encodeURIComponent(s); }
  function waPhone(t) { var d = u.digits(t); return d.length === 10 ? "52" + d : d; }

  function mount(root, prof, ctx) {
    el = root; p = prof; u = ctx;
    S = { view: "proximas", citas: [], bloqueos: [], loading: false, error: "", sure: null, owner: null, msg: "" };
    if (!bound) { bound = true; root.addEventListener("click", onClick); root.addEventListener("submit", onSubmit); }
    draw();
    if (N.enabled() && N.session()) load();
    clearInterval(timer);
    timer = setInterval(function () { if (!document.hidden && N.session() && S && S.owner) load(true); }, 30000);
  }
  function leave() { clearInterval(timer); timer = null; }

  function load(silent) {
    if (!silent) { S.loading = true; S.error = ""; draw(); }
    var now = Date.now();
    return Promise.all([
      N.rest("GET", "perfiles_duenos?perfil=eq." + q(p.slug) + "&select=perfil"),
      N.rest("GET", "citas?perfil=eq." + q(p.slug) + "&inicio=gte." + q(iso(now - 45 * 864e5)) + "&order=inicio.asc&limit=1000&select=id,codigo,inicio,fin,servicio,duracion,nombre,usuario,telefono,correo,nota,estado,creada"),
      N.rest("GET", "bloqueos?perfil=eq." + q(p.slug) + "&fin=gte." + q(iso(now)) + "&order=inicio.asc&select=id,inicio,fin,motivo")
    ]).then(function (r) {
      S.owner = (r[0] || []).length > 0; S.citas = r[1] || []; S.bloqueos = r[2] || []; S.loading = false; S.error = S.owner ? "" : "Esta cuenta no administra este perfil.";
      draw();
    }, function (e) {
      S.loading = false;
      if (e && e.status === 401 || /sin sesión|JWT/i.test((e && e.message) || "")) { N.logout(); S.msg = "Tu sesión venció. Entra de nuevo."; }
      else if (!silent) S.error = "No pudimos cargar la agenda. Revisa tu conexión.";
      draw();
    });
  }

  function stat(e) { return '<span class="pst st-' + e + '">' + ({ pendiente: "Por confirmar", confirmada: "Confirmada", cancelada: "Cancelada" }[e] || e) + "</span>"; }

  function citaRow(c, actions) {
    var wa = "https://wa.me/" + waPhone(c.telefono) + "?text=" + q("Hola " + c.nombre.split(" ")[0] + ", sobre tu cita " + c.codigo + " (" + c.servicio + "), " + T.longDay(Date.parse(c.inicio), tz()) + " a las " + T.hhmm(Date.parse(c.inicio), tz()) + ": ");
    var a = "";
    if (actions) {
      if (S.sure === c.id) a = '<span class="dim">¿Cancelar?</span><button class="link danger" type="button" data-pa="cancel-yes" data-id="' + c.id + '">Sí</button><button class="link" type="button" data-pa="cancel-no">No</button>';
      else a = (c.estado === "pendiente" ? '<button class="btn sm main" type="button" data-pa="ok" data-id="' + c.id + '">Confirmar</button>' : "") +
        '<a class="btn sm" href="' + wa + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + u.ic("whatsapp") + '</a><button class="link danger" type="button" data-pa="cancel" data-id="' + c.id + '">Cancelar</button>';
    }
    return '<div class="pc"><div class="pc-t"><b>' + T.hhmm(Date.parse(c.inicio), tz()) + '</b><span class="mono">' + c.duracion + ' min</span></div>' +
      '<div class="pc-m"><b>' + u.esc(c.nombre) + (c.usuario ? '<span class="usr">' + u.esc(c.usuario) + "</span>" : "") + "</b><span>" + u.esc(c.servicio) + '</span><a href="tel:' + u.esc(String(c.telefono).replace(/[^\d+]/g, "")) + '">' + u.esc(u.fmtCel ? u.fmtCel(c.telefono) : c.telefono) + "</a>" + (c.correo ? "<span>" + u.esc(c.correo) + "</span>" : "") + (c.nota ? "<em>“" + u.esc(c.nota) + "”</em>" : "") + "</div>" +
      '<div class="pc-a">' + stat(c.estado) + '<div class="pc-b">' + a + "</div></div></div>";
  }

  function proximas() {
    var now = Date.now(), up = S.citas.filter(function (c) { return c.estado !== "cancelada" && Date.parse(c.fin) >= now; }), html = "", day = "";
    var pend = up.filter(function (c) { return c.estado === "pendiente"; }).length, hoy = up.filter(function (c) { return T.dayKey(Date.parse(c.inicio), tz()) === T.dayKey(now, tz()); }).length;
    if (!up.length) return '<p class="dim pn-empty">No hay citas próximas.</p>';
    html = '<p class="dim pn-sum"><b>' + up.length + "</b> próximas · <b>" + pend + "</b> por confirmar · <b>" + hoy + "</b> hoy</p>";
    up.forEach(function (c) {
      var k = T.dayKey(Date.parse(c.inicio), tz());
      if (k !== day) { day = k; html += '<div class="pd mono">' + T.longDay(Date.parse(c.inicio), tz()) + "</div>"; }
      html += citaRow(c, true);
    });
    return html;
  }
  function historial() {
    var now = Date.now(), h = S.citas.filter(function (c) { return c.estado === "cancelada" || Date.parse(c.fin) < now; }).sort(function (a, b) { return Date.parse(b.inicio) - Date.parse(a.inicio); }).slice(0, 40), day = "", html = "";
    if (!h.length) return '<p class="dim pn-empty">Todavía no hay historial.</p>';
    h.forEach(function (c) { var k = T.dayKey(Date.parse(c.inicio), tz()); if (k !== day) { day = k; html += '<div class="pd mono">' + T.longDay(Date.parse(c.inicio), tz()) + "</div>"; } html += citaRow(c, false); });
    return html;
  }
  function bloqueos() {
    var t = T.parts(Date.now(), tz()), today = T.key(t.y, t.m, t.d);
    return '<form id="pblock" class="pblock" novalidate><label class="fld"><span class="mono">Día</span><input type="date" name="day" min="' + today + '" required></label>' +
      '<label class="fld"><span class="mono">Desde</span><input type="time" name="from" value="09:00" required></label><label class="fld"><span class="mono">Hasta</span><input type="time" name="to" value="19:00" required></label>' +
      '<label class="fld wide"><span class="mono">Motivo (opcional)</span><input name="why" maxlength="120" placeholder="Vacaciones, junta, comida…"></label>' +
      '<button class="btn main" type="submit">' + u.ic("check") + " Bloquear horario</button></form><div class=\"err\" id=\"perr\" role=\"alert\"></div>" +
      (S.bloqueos.length ? '<div class="pd mono">Bloqueos activos</div>' + S.bloqueos.map(function (b) {
        var s = Date.parse(b.inicio), e = Date.parse(b.fin);
        return '<div class="pc bl"><div class="pc-t"><b>' + T.hhmm(s, tz()) + '</b><span class="mono">a ' + T.hhmm(e, tz()) + '</span></div><div class="pc-m"><b>' + T.longDay(s, tz()) + "</b><span>" + u.esc(b.motivo || "Bloqueado") + '</span></div><div class="pc-a"><div class="pc-b"><button class="link danger" type="button" data-pa="unblock" data-id="' + b.id + '">Quitar</button></div></div></div>';
      }).join("") : '<p class="dim pn-empty">No hay horarios bloqueados.</p>');
  }

  function head(right) { return '<div class="pn-h"><div><div class="eyebrow mono">Panel · ' + u.esc(p.company || p.name) + '</div><h2 class="h2">Agenda<br><em>del consultorio.</em></h2></div>' + (right || "") + "</div>"; }
  function draw() {
    if (!el) return;
    if (!N.enabled()) { el.innerHTML = '<div class="pn">' + head() + '<div class="glass pn-b"><p class="big">La agenda compartida todavía no está conectada.</p><p class="dim" style="margin-top:12px">Falta llenar <b>cloud</b> en js/profiles.js (ver README).</p></div></div>'; return; }
    var s = N.session();
    if (!s) {
      el.innerHTML = '<div class="pn">' + head() + '<form class="glass pn-b" id="plogin" novalidate><span class="mono">Acceso del consultorio</span>' +
        '<label class="fld"><span class="mono">Correo</span><input name="email" type="email" autocomplete="username" required></label><label class="fld"><span class="mono">Contraseña</span><input name="pass" type="password" autocomplete="current-password" required></label>' +
        '<div class="err" id="perr" role="alert">' + u.esc(S.msg || "") + '</div><button class="btn main" type="submit">Entrar ' + u.ic("arrow") + "</button></form></div>";
      return;
    }
    var up = S.citas.filter(function (c) { return c.estado !== "cancelada" && Date.parse(c.fin) >= Date.now(); }).length;
    var tabs = [["proximas", "Próximas" + (S.owner ? " (" + up + ")" : "")], ["bloqueos", "Bloqueos"], ["historial", "Historial"]];
    var body = S.loading ? '<p class="dim pn-empty">Cargando…</p>' : (S.error ? '<p class="err" style="min-height:0">' + u.esc(S.error) + "</p>" : (S.view === "proximas" ? proximas() : S.view === "bloqueos" ? bloqueos() : historial()));
    var top = '<div class="pn-top"><span class="mono">' + u.esc(s.email || "") + '</span><button class="btn sm" type="button" data-pa="refresh">Actualizar</button><button class="btn sm" type="button" data-pa="logout">Salir</button></div>';
    el.innerHTML = '<div class="pn">' + head(top) + '<div class="glass pn-b"><div class="stabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-pa="view" data-v="' + t[0] + '" aria-selected="' + (S.view === t[0]) + '">' + t[1] + "</button>"; }).join("") + '</div><div id="pnBody">' + body + "</div></div></div>";
  }

  function act(promise, okMsg) {
    return promise.then(function () { if (okMsg) u.toast(okMsg); return load(true); }, function (e) { u.toast((e && e.status === 409) ? "Ese horario ya está ocupado." : "No se pudo guardar. Inténtalo de nuevo."); return load(true); });
  }
  function onClick(e) {
    var b = e.target.closest("[data-pa]"); if (!b) return;
    var a = b.dataset.pa, id = b.dataset.id;
    if (a === "view") { S.view = b.dataset.v; S.sure = null; draw(); }
    else if (a === "refresh") load();
    else if (a === "logout") { N.logout(); S.msg = ""; S.owner = null; S.citas = []; draw(); }
    else if (a === "ok") act(N.rest("PATCH", "citas?id=eq." + q(id), { estado: "confirmada" }, "return=minimal"), "Cita confirmada");
    else if (a === "cancel") { S.sure = id; draw(); }
    else if (a === "cancel-no") { S.sure = null; draw(); }
    else if (a === "cancel-yes") { S.sure = null; act(N.rest("PATCH", "citas?id=eq." + q(id), { estado: "cancelada" }, "return=minimal"), "Cita cancelada"); }
    else if (a === "unblock") act(N.rest("DELETE", "bloqueos?id=eq." + q(id), null, "return=minimal"), "Bloqueo quitado");
  }
  function onSubmit(e) {
    e.preventDefault();
    var f = e.target, err = document.getElementById("perr");
    if (f.id === "plogin") {
      var btn = f.querySelector("button"); btn.disabled = true;
      N.login(f.email.value.trim(), f.pass.value).then(function () { S.msg = ""; load(); }, function (er) { btn.disabled = false; err.textContent = (er && er.status === 400) ? "Correo o contraseña incorrectos." : "No pudimos entrar. Revisa tu conexión."; });
    } else if (f.id === "pblock") {
      var d = (f.day.value || "").split("-").map(Number), a = (f.from.value || "").split(":").map(Number), z = (f.to.value || "").split(":").map(Number);
      if (d.length < 3 || !d[0] || a.length < 2 || z.length < 2) { err.textContent = "Elige el día y las horas."; return; }
      var s = T.zoned(d[0], d[1], d[2], a[0], a[1], tz()), en = T.zoned(d[0], d[1], d[2], z[0], z[1], tz());
      if (en <= s) { err.textContent = "La hora final debe ser después de la inicial."; return; }
      err.textContent = "";
      act(N.rest("POST", "bloqueos", { perfil: p.slug, inicio: iso(s), fin: iso(en), motivo: f.why.value.trim() || null }, "return=minimal"), "Horario bloqueado");
    }
  }
  return { mount: mount, leave: leave };
})();
