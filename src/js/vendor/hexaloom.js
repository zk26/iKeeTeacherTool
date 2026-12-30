/* ============================================================
 * HexaLoom（六织码）JS 编码内核 + 六边形渲染
 * 与 hexaloom.py 的编码管线逐位一致：
 *   文本 → UTF-8 → [2 字节长度 + 载荷 + 补零] → RS → 位流
 *        → 4 个 axial 掩模打分（六邻域惩罚）→ 格式区 CRC-6（含版本号）→ 渲染
 * 多版本 v0..v7，容量 32B ~ 2738B；渲染支持 DIY（风格/配色/静区/SVG）。
 * 浏览器（window.Hexaloom）与 Node（module.exports）双端可用。
 * ============================================================ */
(function (global) {
  'use strict';

  // ---------- 常量（与 hexaloom.py 对齐） ----------
  var NSYM_DEFAULT = 12;
  var SIZE = 16.0;
  var SQ3 = Math.sqrt(3);
  var LINE = 2;
  var GAP = 2.6;
  var FMT_CRC_POLY = 0x61;             // 0b1100001

  // 整数蜂窝晶格（与 Python 相同）
  var U_STEP = Math.round(SIZE * SQ3);        // 28
  var V_STEP_X = Math.round(SIZE * SQ3 / 2);  // 14
  var V_STEP_Y = Math.round(SIZE * 1.5);      // 24

  // 版本表：ver -> [RING, NSYM, 载荷字节]
  var VERSIONS = {
    0: [12, 12, 32],
    1: [16, 20, 64],
    2: [22, 36, 131],
    3: [30, 64, 256],
    4: [40, 96, 483],
    5: [54, 140, 927],
    6: [72, 200, 1711],
    7: [90, 260, 2738]
  };
  var MAX_VER = 7;

  // 主题预设：渐变起止色 / 外圈色 / 背景
  var THEMES = {
    mono:   { label: '经典黑白', c1: '#111111', c2: '#555555', frame: '#111111', bg: '#ffffff' },
    jade:   { label: 'jade 翡翠', c1: '#2e7d54', c2: '#4cc98a', frame: '#7d2d3f', bg: '#ffffff' },
    ink:    { label: 'ink 玄墨',  c1: '#1e3a5c', c2: '#3f6fa8', frame: '#8c5f19', bg: '#ffffff' },
    neon:   { label: 'neon 霓虹', c1: '#4a1f8c', c2: '#a24bd8', frame: '#69236f', bg: '#ffffff' },
    sunset: { label: 'sunset 日落', c1: '#e8590c', c2: '#ffd166', frame: '#b3421f', bg: '#ffffff' },
    ocean:  { label: 'ocean 海洋',  c1: '#0077b6', c2: '#48cae4', frame: '#0b4f6c', bg: '#ffffff' },
    grape:  { label: 'grape 葡萄',  c1: '#7b2cbf', c2: '#c77dff', frame: '#4a1259', bg: '#ffffff' },
    forest: { label: 'forest 森林', c1: '#2d6a4f', c2: '#95d5b2', frame: '#1b4332', bg: '#ffffff' },
    candy:  { label: 'candy 糖果',  c1: '#ff6fb5', c2: '#ffd166', frame: '#d63384', bg: '#ffffff' },
    gold:   { label: 'gold 鎏金',   c1: '#b8860b', c2: '#ffe066', frame: '#6b4a00', bg: '#ffffff' },
    rose:   { label: 'rose 玫瑰',   c1: '#c9184a', c2: '#ff8fa3', frame: '#8a1c4c', bg: '#ffffff' },
    sky:    { label: 'sky 天空',    c1: '#1976d2', c2: '#90caf9', frame: '#155e9c', bg: '#ffffff' }
  };
  var THEME_ORDER = ['mono', 'jade', 'ink', 'neon', 'sunset', 'ocean',
                     'grape', 'forest', 'candy', 'gold', 'rose', 'sky'];

  // ---------- GF(2^8) ----------
  var PRIM = 0x11d;
  var EXP = new Array(512), LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x; LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= PRIM;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();

  function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
  function gfDiv(a, b) {
    if (b === 0) throw new Error('GF: div by zero');
    return a === 0 ? 0 : EXP[((LOG[a] - LOG[b]) % 255 + 255) % 255];
  }
  function gfPow(a, n) {
    if (n === 0) return 1;
    return EXP[(LOG[a] * ((n % 255) + 255) % 255) % 255];
  }
  function polyEval(p, x) {
    var y = p[0];
    for (var i = 1; i < p.length; i++) y = gfMul(y, x) ^ p[i];
    return y;
  }
  function polyMul(p, q) {
    var r = new Array(p.length + q.length - 1).fill(0);
    for (var i = 0; i < p.length; i++)
      for (var j = 0; j < q.length; j++)
        r[i + j] ^= gfMul(p[i], q[j]);
    return r;
  }
  function rsGenerator(nsym) {
    var g = [1];
    for (var i = 0; i < nsym; i++) g = polyMul(g, [1, gfPow(2, i)]);
    return g;
  }
  function rsEncode(data, nsym) {
    var g = rsGenerator(nsym);
    var rem = new Array(g.length - 1).fill(0);
    for (var d = 0; d < data.length; d++) {
      var f = data[d] ^ rem[0];
      rem.shift(); rem.push(0);
      for (var i = 0; i < g.length - 1; i++) rem[i] ^= gfMul(g[i + 1], f);
    }
    return data.concat(rem);
  }

  // ---------- 蜂窝几何 ----------
  function hexDist(q, r) {
    return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
  }
  var DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

  var _layouts = {};
  function getLayout(ver) {
    if (_layouts[ver]) return _layouts[ver];
    var spec = VERSIONS[ver];
    if (!spec) throw new Error('未知版本 v' + ver);
    var R = spec[0], NSYM = spec[1];
    var CANVAS = (Math.round(SIZE * SQ3 * 2 * R + 214) >> 1) << 1;   // 偶数边长
    var CX = CANVAS / 2, CY = CANVAS / 2;

    var CELLS = [], DIST = [], POS = {};
    for (var r = -R; r <= R; r++) {
      for (var q = -R; q <= R; q++) {
        if (hexDist(q, r) <= R) {
          POS[q + ',' + r] = CELLS.length;
          CELLS.push([q, r]);
          DIST.push(hexDist(q, r));
        }
      }
    }
    var PT = CELLS.map(function (c) {
      return [CX + c[0] * U_STEP + c[1] * V_STEP_X, CY + c[1] * V_STEP_Y];
    });

    var T = R - 1;
    var ANCHOR_AX = [[T, 0], [-T, T], [0, -T]];
    var ANCHOR_SET = {};
    ANCHOR_AX.forEach(function (a) {
      ANCHOR_SET[POS[a[0] + ',' + a[1]]] = true;
      DIRS.forEach(function (d) {
        ANCHOR_SET[POS[(a[0] + d[0]) + ',' + (a[1] + d[1])]] = true;
      });
    });

    var EDGE = {}, INNER = [];
    CELLS.forEach(function (c, i) {
      if (DIST[i] === R) EDGE[i] = true;
      else if (DIST[i] === R - 1 && !ANCHOR_SET[i]) INNER.push(i);
    });
    var FMT_IDX = INNER.slice(0, 32);
    var FMT_A = FMT_IDX.filter(function (_, t) { return t % 2 === 0; });
    var FMT_B = FMT_IDX.filter(function (_, t) { return t % 2 === 1; });

    var FUNC = {};
    Object.keys(EDGE).forEach(function (k) { FUNC[k] = true; });
    Object.keys(ANCHOR_SET).forEach(function (k) { FUNC[k] = true; });
    FMT_IDX.forEach(function (i) { FUNC[i] = true; });

    var DATA_IDX = [];
    for (var i = 0; i < CELLS.length; i++) if (!FUNC[i]) DATA_IDX.push(i);
    DATA_IDX = DATA_IDX.slice(0, (DATA_IDX.length >> 3) << 3);
    var NBYTES = DATA_IDX.length >> 3;
    var K = NBYTES - NSYM;

    var DPOS = {};
    DATA_IDX.forEach(function (idx, t) { DPOS[idx] = t; });

    return _layouts[ver] = {
      ver: ver, RING: R, NSYM: NSYM, CANVAS: CANVAS, CX: CX, CY: CY,
      CELLS: CELLS, POS: POS, PT: PT, DIST: DIST,
      ANCHOR_AX: ANCHOR_AX, ANCHOR_SET: ANCHOR_SET, EDGE: EDGE,
      FMT_A: FMT_A, FMT_B: FMT_B, DATA_IDX: DATA_IDX, DPOS: DPOS,
      NBYTES: NBYTES, K: K
    };
  }

  // ---------- 格式区 / 掩模 ----------
  function fmtBits(ver, ecl, mid) {
    var v = ((ver & 0xF) << 6) | ((ecl & 0x7) << 3) | (mid & 0x7);
    var work = v << 6;
    for (var bit = 15; bit > 5; bit--) {
      if (work & (1 << bit)) work ^= FMT_CRC_POLY << (bit - 6);
    }
    var d = (v << 6) | (work & 0x3f);
    var out = [];
    for (var b = 15; b >= 0; b--) out.push((d >> b) & 1);
    return out;
  }

  function mod(n, m) { return ((n % m) + m) % m; }

  function maskBit(mid, q, r) {
    if (mid === 0) return mod(q + 2 * r, 2);
    if (mid === 1) return mod(q * r, 3) === 0 ? 1 : 0;
    if (mid === 2) return mod(q * q + r * r, 5) < 2 ? 1 : 0;
    return mod(Math.floor((q - r) / 3) + r, 2);
  }

  function penalty(bits, mid, lay) {
    var p = 0, dark = 0;
    for (var t = 0; t < lay.DATA_IDX.length; t++) {
      var i = lay.DATA_IDX[t], q = lay.CELLS[i][0], r = lay.CELLS[i][1];
      var v = bits[t] ^ maskBit(mid, q, r);
      dark += v;
      for (var d = 0; d < 6; d++) {
        var nq = q + DIRS[d][0], nr = r + DIRS[d][1];
        var ni = lay.POS[nq + ',' + nr];
        if (ni === undefined) continue;
        var nt = lay.DPOS[ni];
        if (nt === undefined) continue;
        if ((bits[nt] ^ maskBit(mid, nq, nr)) === v) p += 1;
      }
    }
    p += Math.floor(Math.abs(dark / bits.length - 0.5) * 400);
    return p;
  }

  // ---------- 编码 ----------
  function utf8Bytes(text) {
    return Array.from(new TextEncoder().encode(text));
  }

  /**
   * encode(text, opts) — opts.version=null 自动选最小可容纳版本。
   * 返回 { bits, mask, penalty, bytes, version, K, NBYTES }
   */
  function encode(text, opts) {
    opts = opts || {};
    var raw = utf8Bytes(text);
    var ver = opts.version;
    if (ver === undefined || ver === null) {
      ver = null;
      for (var v = 0; v <= MAX_VER; v++) {
        if (raw.length + 2 <= getLayout(v).K) { ver = v; break; }
      }
      if (ver === null) {
        throw new Error('超过最大容量 ' + (getLayout(MAX_VER).K - 2) +
          ' 字节，当前需要 ' + raw.length);
      }
    } else {
      ver = ver | 0;
      if (!VERSIONS[ver]) throw new Error('未知版本 v' + ver);
    }
    var lay = getLayout(ver);
    if (raw.length + 2 > lay.K) {
      throw new Error('版本 v' + ver + ' 容量 ' + lay.K + ' 字节，当前需要 ' + (raw.length + 2));
    }
    var payload = [raw.length >> 8, raw.length & 0xff].concat(raw);
    while (payload.length < lay.K) payload.push(0);
    var code = rsEncode(payload, lay.NSYM);
    var bits = [];
    code.forEach(function (b) {
      for (var t = 0; t < 8; t++) bits.push((b >> (7 - t)) & 1);
    });
    var best = null;
    for (var mid = 0; mid < 4; mid++) {
      var p = penalty(bits, mid, lay);
      if (best === null || p < best.penalty) best = { penalty: p, mask: mid };
    }
    return {
      bits: bits, mask: best.mask, penalty: best.penalty,
      bytes: raw.length, version: ver, K: lay.K, NBYTES: lay.NBYTES
    };
  }

  // ---------- 颜色 ----------
  function hexToRgb(hex) {
    var h = String(hex || '#000000').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbCss(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
  function rgbHex(c) {
    return '#' + c.map(function (v) {
      return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2);
    }).join('');
  }
  function lerpRgb(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t)
    ];
  }

  // ---------- 渲染选项归一化 ----------
  var CELL_STYLES = ['honeycomb', 'solid', 'outline', 'dot'];
  var EDGE_STYLES = ['solid', 'outline', 'none'];

  function normalizeOpts(opts) {
    opts = opts || {};
    var ver = (opts.version === undefined || opts.version === null) ? 0 : (opts.version | 0);
    var lay = getLayout(ver);
    var themeName = opts.theme && THEMES[opts.theme] ? opts.theme : null;
    var custom = opts.custom || {};
    var pal;
    if (themeName) {
      pal = THEMES[themeName];
    } else {
      pal = {
        c1: custom.c1 || '#2e7d54',
        c2: custom.c2 || '#4cc98a',
        frame: custom.frame || '#111111',
        bg: custom.bg || '#ffffff'
      };
    }
    return {
      lay: lay,
      version: ver,
      bg: pal.bg,
      frame: hexToRgb(pal.frame),
      c1: hexToRgb(pal.c1),
      c2: hexToRgb(pal.c2),
      colorize: themeName !== 'mono',
      mono: themeName === 'mono',
      cell: CELL_STYLES.indexOf(opts.cell) >= 0 ? opts.cell : 'honeycomb',
      edge: EDGE_STYLES.indexOf(opts.edge) >= 0 ? opts.edge : 'solid',
      line: isFinite(opts.line) ? Math.max(0, +opts.line) : LINE,
      gap: isFinite(opts.gap) ? Math.max(0, +opts.gap) : GAP,
      quiet: isFinite(opts.quiet) ? Math.max(0, Math.min(0.25, +opts.quiet)) : 0,
      gradient: opts.gradient !== false,
      pixelSize: Math.max(64, Math.round(opts.pixelSize || lay.CANVAS))
    };
  }

  /** 单元格颜色：mono 纯黑，其余按蜂窝方向双色渐变 */
  function cellColor(q, r, o) {
    if (o.mono) return [0, 0, 0];
    var R = o.lay.RING;
    var t = ((q + R) / (2 * R) + (r + R) / (2 * R)) / 2;
    return o.gradient ? lerpRgb(o.c1, o.c2, t) : o.c1.slice();
  }

  // ---------- 几何辅助 ----------
  function hexPts(cx, cy, scale) {
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = (Math.PI / 180) * (60 * i + 30);
      pts.push([cx + scale * Math.cos(a), cy + scale * Math.sin(a)]);
    }
    return pts;
  }

  function buildBmap(bits, mid, lay) {
    var fb = fmtBits(lay.ver, 3, mid);
    var bmap = {};
    lay.DATA_IDX.forEach(function (i, t) {
      bmap[i] = bits[t] ^ maskBit(mid, lay.CELLS[i][0], lay.CELLS[i][1]);
    });
    lay.FMT_A.concat(lay.FMT_B).forEach(function (i, t) {
      bmap[i] = fb[t % 16];
    });
    return bmap;
  }

  /** 场景绘制（画布与 SVG 共用） */
  function drawScene(P, bits, mid, o) {
    var lay = o.lay;
    var bmap = buildBmap(bits, mid, lay);

    // (a) 外圈
    if (o.edge !== 'none') {
      Object.keys(lay.EDGE).forEach(function (k) {
        var i = +k, p = lay.PT[i];
        if (o.edge === 'solid') P.fillHex(p[0], p[1], SIZE, o.frame);
        else P.ringHex(p[0], p[1], SIZE, o.line, o.frame);
      });
    }

    // (b) 数据 / 格式格
    lay.CELLS.forEach(function (c, i) {
      if (bmap[i] === undefined) return;
      var v = bmap[i], p = lay.PT[i];
      var col = cellColor(c[0], c[1], o);
      if (o.cell === 'honeycomb') {
        P.ringHex(p[0], p[1], SIZE, o.line, col);
        if (v) P.fillHex(p[0], p[1], SIZE - o.gap, col);
      } else if (o.cell === 'solid') {
        if (v) P.fillHex(p[0], p[1], SIZE, col);
      } else if (o.cell === 'outline') {
        if (v) P.ringHex(p[0], p[1], SIZE, Math.max(o.line, 1.2), col);
      } else if (o.cell === 'dot') {
        if (v) P.fillHex(p[0], p[1], SIZE * 0.55, col);
      }
    });

    // (c) 定位标（解码依赖，不随风格变化）
    lay.ANCHOR_AX.forEach(function (a) {
      var p0 = lay.PT[lay.POS[a[0] + ',' + a[1]]];
      DIRS.forEach(function (d) {
        var p = lay.PT[lay.POS[(a[0] + d[0]) + ',' + (a[1] + d[1])]];
        P.fillHex(p[0], p[1], SIZE, o.frame);
      });
      P.ringHex(p0[0], p0[1], SIZE * 0.72, LINE, o.frame);
    });
  }

  // ---------- Canvas 渲染 ----------
  function makeCanvasPainter(ctx) {
    function addHex(cx, cy, scale) {
      var pts = hexPts(cx, cy, scale);
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < 6; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    }
    return {
      fillHex: function (cx, cy, scale, color) {
        ctx.beginPath(); addHex(cx, cy, scale);
        ctx.fillStyle = rgbCss(color); ctx.fill();
      },
      ringHex: function (cx, cy, scale, line, color) {
        if (line <= 0) return;
        ctx.beginPath();
        addHex(cx, cy, scale);
        addHex(cx, cy, scale - line);
        ctx.fillStyle = rgbCss(color); ctx.fill('evenodd');
      }
    };
  }

  /**
   * render(canvas, bits, mid, opts)
   * opts: { version, theme, custom:{c1,c2,frame,bg}, cell, edge, line, gap, quiet, gradient, pixelSize }
   */
  function render(canvas, bits, mid, opts) {
    var o = normalizeOpts(opts);
    var lay = o.lay;
    canvas.width = o.pixelSize; canvas.height = o.pixelSize;
    var ctx = canvas.getContext('2d');
    var extent = lay.CANVAS * (1 + 2 * o.quiet);
    var k = o.pixelSize / extent;
    ctx.setTransform(k, 0, 0, k, k * lay.CANVAS * o.quiet, k * lay.CANVAS * o.quiet);
    ctx.fillStyle = o.bg;
    ctx.fillRect(-lay.CANVAS * o.quiet, -lay.CANVAS * o.quiet, extent, extent);
    drawScene(makeCanvasPainter(ctx), bits, mid, o);
    return canvas;
  }

  // ---------- SVG 渲染 ----------
  function svgHexPath(cx, cy, scale) {
    return hexPts(cx, cy, scale).map(function (p) {
      return (Math.round(p[0] * 100) / 100) + ',' + (Math.round(p[1] * 100) / 100);
    }).join(' L ') + ' Z';
  }

  function makeSvgPainter(parts) {
    return {
      fillHex: function (cx, cy, scale, color) {
        parts.push('<path d="M ' + svgHexPath(cx, cy, scale) + '" fill="' + rgbHex(color) + '"/>');
      },
      ringHex: function (cx, cy, scale, line, color) {
        if (line <= 0) return;
        parts.push('<path d="M ' + svgHexPath(cx, cy, scale) +
          ' M ' + svgHexPath(cx, cy, scale - line) +
          '" fill="' + rgbHex(color) + '" fill-rule="evenodd"/>');
      }
    };
  }

  function renderSVG(bits, mid, opts) {
    var o = normalizeOpts(opts);
    var lay = o.lay;
    var px = o.pixelSize;
    var extent = lay.CANVAS * (1 + 2 * o.quiet);
    var k = px / extent;
    var off = k * lay.CANVAS * o.quiet;
    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px +
      '" viewBox="0 0 ' + px + ' ' + px + '">');
    parts.push('<rect width="' + px + '" height="' + px + '" fill="' + rgbHex(hexToRgb(o.bg)) + '"/>');
    parts.push('<g transform="translate(' + off.toFixed(2) + ',' + off.toFixed(2) + ') scale(' + k.toFixed(6) + ')">');
    drawScene(makeSvgPainter(parts), bits, mid, o);
    parts.push('</g></svg>');
    return parts.join('\n');
  }

  function renderDataURL(bits, mid, opts) {
    var c = (typeof document !== 'undefined')
      ? document.createElement('canvas')
      : null;
    if (!c) throw new Error('renderDataURL 需要浏览器环境');
    render(c, bits, mid, opts);
    return c.toDataURL('image/png');
  }

  var Hexaloom = {
    VERSIONS: VERSIONS, MAX_VER: MAX_VER,
    THEMES: THEMES, THEME_ORDER: THEME_ORDER,
    CELL_STYLES: CELL_STYLES, EDGE_STYLES: EDGE_STYLES,
    SIZE: SIZE,
    getLayout: getLayout,
    capacityOf: function (ver) { return VERSIONS[ver][2]; },
    encode: encode, render: render, renderSVG: renderSVG,
    renderDataURL: renderDataURL, utf8Bytes: utf8Bytes,
    hexToRgb: hexToRgb, rgbHex: rgbHex
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Hexaloom;
  global.Hexaloom = Hexaloom;
})(typeof window !== 'undefined' ? window : globalThis);
