/* ============================================================
   QR propio (sin librerías): modo byte, nivel de corrección M,
   versiones 1 a 10 (hasta 213 caracteres, de sobra para un enlace).
   Uso:  QR.svg("https://...", { color:"#111", size:240 })  ->  texto SVG
   ============================================================ */
window.QR = (function () {
  /* por versión: [bytes ECC por bloque, bloques grupo 1, datos g1, bloques grupo 2, datos g2] (nivel M) */
  var EC = [null, [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0],
    [16, 4, 27, 0, 0], [18, 4, 31, 0, 0], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

  /* campo de Galois GF(256) */
  var EXP = new Array(512), LOG = new Array(256);
  (function () { var x = 1; for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  function gmul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
  function genPoly(n) { var p = [1]; for (var i = 0; i < n; i++) { var q = new Array(p.length + 1).fill(0); for (var j = 0; j < p.length; j++) { q[j] ^= p[j]; q[j + 1] ^= gmul(p[j], EXP[i]); } p = q; } return p; }
  function rs(data, n) { var g = genPoly(n), r = new Array(n).fill(0); for (var i = 0; i < data.length; i++) { var f = data[i] ^ r[0]; r.shift(); r.push(0); if (f) for (var j = 0; j < n; j++) r[j] ^= gmul(g[j + 1], f); } return r; }

  function utf8(s) { return Array.prototype.slice.call(new TextEncoder().encode(s)); }

  function pickVersion(len) {
    for (var v = 1; v <= 10; v++) { var e = EC[v], cap = e[1] * e[2] + e[3] * e[4], head = v < 10 ? 2 : 3; if (len + head <= cap) return v; }
    throw new Error("Enlace demasiado largo para el QR");
  }

  function makeCodewords(bytes, v) {
    var e = EC[v], total = e[1] * e[2] + e[3] * e[4], bits = [];
    function put(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    var cap = total * 8;
    for (var t = 0; t < 4 && bits.length < cap; t++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    var pad = [0xec, 0x11], pi = 0;
    while (bits.length < cap) { put(pad[pi++ % 2], 8); }
    var data = []; for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var k = 0; k < 8; k++) b = (b << 1) | bits[i + k]; data.push(b); }
    /* bloques + corrección de errores + intercalado */
    var blocks = [], ecs = [], pos = 0;
    for (var g = 0; g < e[1] + e[3]; g++) { var n = g < e[1] ? e[2] : e[4]; var blk = data.slice(pos, pos + n); pos += n; blocks.push(blk); ecs.push(rs(blk, e[0])); }
    var out = [], maxd = Math.max(e[2], e[4]);
    for (i = 0; i < maxd; i++) blocks.forEach(function (b) { if (i < b.length) out.push(b[i]); });
    for (i = 0; i < e[0]; i++) ecs.forEach(function (b) { out.push(b[i]); });
    return out;
  }

  function build(text) {
    var bytes = utf8(text), v = pickVersion(bytes.length), size = 17 + 4 * v;
    var cw = makeCodewords(bytes, v);
    var M = [], F = []; /* módulos y marca de "reservado" */
    for (var y = 0; y < size; y++) { M.push(new Array(size).fill(0)); F.push(new Array(size).fill(0)); }
    function setf(x, y, d) { if (x < 0 || y < 0 || x >= size || y >= size) return; M[y][x] = d ? 1 : 0; F[y][x] = 1; }
    function finder(cx, cy) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var m = Math.max(Math.abs(dx), Math.abs(dy)); setf(cx + dx, cy + dy, m !== 2 && m !== 4); } }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var al = ALIGN[v];
    for (var i = 0; i < al.length; i++) for (var j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setf(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    for (i = 8; i < size - 8; i++) { setf(6, i, i % 2 === 0); setf(i, 6, i % 2 === 0); }
    setf(8, size - 8, true); /* módulo oscuro */
    /* reservar zonas de formato y versión */
    for (i = 0; i < 9; i++) { if (!F[8][i]) { F[8][i] = 1; } if (!F[i][8]) { F[i][8] = 1; } }
    for (i = 0; i < 8; i++) { F[8][size - 1 - i] = 1; F[size - 1 - i][8] = 1; }
    if (v >= 7) for (i = 0; i < 6; i++) for (j = 0; j < 3; j++) { F[i][size - 11 + j] = 1; F[size - 11 + j][i] = 1; }

    /* colocar datos en zigzag */
    var bitsArr = []; cw.forEach(function (b) { for (var k = 7; k >= 0; k--) bitsArr.push((b >> k) & 1); });
    var bi = 0, up = true;
    for (var x = size - 1; x > 0; x -= 2) {
      if (x === 6) x--;
      for (var n = 0; n < size; n++) {
        var yy = up ? size - 1 - n : n;
        for (var c = 0; c < 2; c++) { var xx = x - c; if (!F[yy][xx]) { M[yy][xx] = bi < bitsArr.length ? bitsArr[bi] : 0; bi++; } }
      }
      up = !up;
    }

    var masks = [
      function (r, c) { return (r + c) % 2 === 0; }, function (r) { return r % 2 === 0; }, function (r, c) { return c % 3 === 0; }, function (r, c) { return (r + c) % 3 === 0; },
      function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; }, function (r, c) { return (r * c) % 2 + (r * c) % 3 === 0; },
      function (r, c) { return ((r * c) % 2 + (r * c) % 3) % 2 === 0; }, function (r, c) { return ((r + c) % 2 + (r * c) % 3) % 2 === 0; }
    ];

    function withMask(mi) {
      var G = M.map(function (row) { return row.slice(); });
      for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) if (!F[r][c] && masks[mi](r, c)) G[r][c] ^= 1;
      /* formato: nivel M = 00, + máscara */
      var fmt = (((0 << 3) | mi) << 10) | bchFmt(((0 << 3) | mi)); fmt ^= 0x5412;
      for (var k = 0; k < 15; k++) {
        var bit = (fmt >> k) & 1;
        if (k < 6) G[k][8] = bit; else if (k < 8) G[k + 1][8] = bit; else G[size - 15 + k][8] = bit;
        if (k < 8) G[8][size - 1 - k] = bit; else if (k < 9) G[8][15 - k] = bit; else G[8][14 - k] = bit;
      }
      G[size - 8][8] = 1;
      if (v >= 7) {
        var ver = (v << 12) | bchVer(v);
        for (k = 0; k < 18; k++) { var b2 = (ver >> k) & 1, a = Math.floor(k / 3), b = k % 3 + size - 11; G[a][b] = b2; G[b][a] = b2; }
      }
      return G;
    }
    function bchFmt(d) { var r = d << 10; for (var i = 14; i >= 10; i--) if ((r >> i) & 1) r ^= 0x537 << (i - 10); return r & 0x3ff; }
    function bchVer(d) { var r = d << 12; for (var i = 17; i >= 12; i--) if ((r >> i) & 1) r ^= 0x1f25 << (i - 12); return r & 0xfff; }

    function penalty(G) {
      var p = 0, r, c, run, k;
      for (r = 0; r < size; r++) { run = 1; for (c = 1; c < size; c++) { if (G[r][c] === G[r][c - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (c = 0; c < size; c++) { run = 1; for (r = 1; r < size; r++) { if (G[r][c] === G[r - 1][c]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (r = 0; r < size - 1; r++) for (c = 0; c < size - 1; c++) { var s = G[r][c] + G[r][c + 1] + G[r + 1][c] + G[r + 1][c + 1]; if (s === 0 || s === 4) p += 3; }
      var pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      function match(arr, st, pt) { for (var i = 0; i < 11; i++) if (arr[st + i] !== pt[i]) return false; return true; }
      for (r = 0; r < size; r++) for (c = 0; c <= size - 11; c++) { if (match(G[r], c, pat1)) p += 40; if (match(G[r], c, pat2)) p += 40; }
      for (c = 0; c < size; c++) { var col = []; for (r = 0; r < size; r++) col.push(G[r][c]); for (r = 0; r <= size - 11; r++) { if (match(col, r, pat1)) p += 40; if (match(col, r, pat2)) p += 40; } }
      var dark = 0; for (r = 0; r < size; r++) for (c = 0; c < size; c++) dark += G[r][c];
      p += Math.floor(Math.abs(dark * 20 / (size * size) - 10)) * 10;
      return p;
    }
    var best = null, bp = 1e9;
    for (var mi = 0; mi < 8; mi++) { var Gm = withMask(mi), pp = penalty(Gm); if (pp < bp) { bp = pp; best = Gm; } }
    return best;
  }

  function svg(text, o) {
    o = o || {};
    var G = build(text), n = G.length, q = o.quiet == null ? 2 : o.quiet, d = "";
    for (var y = 0; y < n; y++) { var x = 0; while (x < n) { if (G[y][x]) { var s = x; while (x < n && G[y][x]) x++; d += "M" + (s + q) + " " + (y + q) + "h" + (x - s) + "v1h-" + (x - s) + "z"; } else x++; } }
    var t = n + q * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '" width="' + (o.size || 240) + '" height="' + (o.size || 240) + '" shape-rendering="crispEdges" role="img" aria-label="Código QR"><rect width="' + t + '" height="' + t + '" fill="' + (o.bg || "#fff") + '"/><path d="' + d + '" fill="' + (o.color || "#111114") + '"/></svg>';
  }
  return { svg: svg, matrix: build };
})();
