/* ============================================================
   TIEMPO · horas siempre en la zona del consultorio
   Así "10:30" es 10:30 allá, sin importar desde dónde la mire el visitante.
   ============================================================ */
window.Tiempo = (function () {
  var DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }, cache = {};
  function pad(n) { return String(n).padStart(2, "0"); }
  function fmt(tz) { return cache[tz] || (cache[tz] = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" })); }
  /* ms -> {y,m,d,h,mi,wd} vistos en la zona tz */
  function parts(ms, tz) {
    var o = {}; fmt(tz).formatToParts(new Date(ms)).forEach(function (x) { o[x.type] = x.value; });
    return { y: +o.year, m: +o.month, d: +o.day, h: (+o.hour) % 24, mi: +o.minute, wd: DOW[o.weekday] };
  }
  /* año, mes, día, hora, minuto de reloj en tz -> ms reales */
  function zoned(y, m, d, h, mi, tz) {
    var want = Date.UTC(y, m - 1, d, h, mi), g = want;
    for (var i = 0; i < 3; i++) { var t = parts(g, tz), diff = want - Date.UTC(t.y, t.m - 1, t.d, t.h, t.mi); if (!diff) break; g += diff; }
    return g;
  }
  function addDays(y, m, d, n) { var t = new Date(Date.UTC(y, m - 1, d + n)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), wd: t.getUTCDay() }; }
  function key(y, m, d) { return y + "-" + pad(m) + "-" + pad(d); }
  function hhmm(ms, tz) { var t = parts(ms, tz); return pad(t.h) + ":" + pad(t.mi); }
  function dayKey(ms, tz) { var t = parts(ms, tz); return key(t.y, t.m, t.d); }
  /* texto de un día de calendario (sin zona: es una fecha, no un instante) */
  function dayText(y, m, d, opts) { return new Intl.DateTimeFormat("es-MX", Object.assign({ timeZone: "UTC" }, opts)).format(Date.UTC(y, m - 1, d)); }
  /* texto de un instante en tz */
  function text(ms, tz, opts) { return new Intl.DateTimeFormat("es-MX", Object.assign({ timeZone: tz }, opts)).format(new Date(ms)); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function longDay(ms, tz) { return cap(text(ms, tz, { weekday: "long", day: "numeric", month: "long" })); }
  function stamp(ms) { var d = new Date(ms); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + "00Z"; }
  return { parts: parts, zoned: zoned, addDays: addDays, key: key, hhmm: hhmm, dayKey: dayKey, dayText: dayText, text: text, longDay: longDay, stamp: stamp, pad: pad, cap: cap };
})();
