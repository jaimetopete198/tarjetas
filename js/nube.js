/* ============================================================
   NUBE · agenda compartida (Supabase por REST, sin librerías)
   Se activa solo si window.TARJETAS.cloud = { url, key } está lleno.
   La llave que va aquí es la PÚBLICA (anon / publishable): puede estar
   en la web. Los datos personales los protege la base (ver supabase/setup.sql).
   ============================================================ */
window.Nube = (function () {
  var C = (window.TARJETAS && window.TARJETAS.cloud) || {}, SK = "tarjetas:auth";
  function enabled() { return !!(C.url && C.key); }
  function base() { return String(C.url).replace(/\/+$/, ""); }
  function headers(tok, extra) {
    var h = { "Content-Type": "application/json", apikey: C.key };
    if (tok) h.Authorization = "Bearer " + tok; else if (/^eyJ/.test(C.key)) h.Authorization = "Bearer " + C.key;
    for (var k in (extra || {})) h[k] = extra[k];
    return h;
  }
  function req(method, path, body, tok, extra) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null, timer = ctl && setTimeout(function () { ctl.abort(); }, 12000);
    return fetch(base() + path, { method: method, headers: headers(tok, extra), body: body == null ? undefined : JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (timer) clearTimeout(timer);
        return r.text().then(function (t) {
          var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { }
          if (!r.ok) { var e = new Error((j && (j.message || j.error_description || j.msg || j.hint)) || ("http " + r.status)); e.status = r.status; e.body = j; throw e; }
          return j;
        });
      }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  /* funciones públicas de la agenda */
  function rpc(fn, body) { return req("POST", "/rest/v1/rpc/" + fn, body || {}); }

  /* sesión del consultorio */
  function session() { try { return JSON.parse(localStorage.getItem(SK) || "null"); } catch (e) { return null; } }
  function save(s, email) {
    if (!s) { localStorage.removeItem(SK); return; }
    localStorage.setItem(SK, JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token, expires_at: Date.now() + ((s.expires_in || 3600) - 30) * 1000, email: (s.user && s.user.email) || email || "" }));
  }
  function login(email, pw) { return req("POST", "/auth/v1/token?grant_type=password", { email: email, password: pw }).then(function (s) { save(s, email); return session(); }); }
  function refresh() {
    var s = session(); if (!s || !s.refresh_token) return Promise.reject(new Error("sin sesión"));
    return req("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh_token }).then(function (n) { save(n, s.email); return session(); });
  }
  function token() {
    var s = session(); if (!s) return Promise.reject(new Error("sin sesión"));
    if (Date.now() < s.expires_at) return Promise.resolve(s.access_token);
    return refresh().then(function (n) { return n.access_token; });
  }
  function logout() { save(null); }
  /* tablas (solo con sesión; la base decide qué filas ve cada dueño) */
  function rest(method, path, body, prefer) {
    return token().then(function (t) { return req(method, "/rest/v1/" + path, body, t, prefer ? { Prefer: prefer } : null); })
      .catch(function (e) { if (e && e.status === 401) { logout(); } throw e; });
  }
  return { enabled: enabled, rpc: rpc, session: session, login: login, logout: logout, rest: rest };
})();
