import { trimCells } from "./patterns";
// Print labels use a monospaced face so on-screen and printed widths agree.
export const MONO =
  "ui-monospace, 'SF Mono', SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";
// Each pattern on a sheet sits inside a dotted cut line. Its name breaks the
// top edge of that line, LF millimetres tall, starting NX from the corner.
export const CUT = { PAD: 2, LF: 3, NX: 3, NP: 0.8, R: 1.5 };
export function layout(S, label) {
  // Compensate only physical distances. Keep A4 and the real peg spacing unchanged.
  const correction = 100 / (S.printerScale || 100),
    pitch = S.pitch * correction;
  const M = 8,
    HH = 28,
    HG = 3,
    RU = 9,
    LAB = 5,
    GAP = 4;
  function area(o) {
    const W = o === "l" ? 297 : 210,
      H = o === "l" ? 210 : 297,
      ay = M + HH + HG;
    return { W, H, ax: M, ay, aw: W - 2 * M, ah: H - M - RU - ay };
  }
  const mctx = document.createElement("canvas").getContext("2d");
  // The name and its size in beads, drawn bold then regular.
  const labParts = (it) => [label(it), ` ${it.w}×${it.h}`];
  function labW(it) {
    const [name, dims] = labParts(it),
      px = CUT.LF * 10;
    mctx.font = `600 ${px}px ${MONO}`;
    const a = mctx.measureText(name).width;
    mctx.font = `400 ${px}px ${MONO}`;
    return (a + mctx.measureText(dims).width) / 10;
  }
  function size(it) {
    const p = pitch,
      tw = labW(it),
      { PAD, NX, NP } = CUT;
    return {
      iw: Math.max(it.w * p + 2 * PAD, NX + tw + NP + PAD),
      ih: LAB + it.h * p + PAD,
      tw,
    };
  }
  function rectOf(it) {
    const s = size(it);
    return { x: it.x, y: it.y, w: s.iw, h: s.ih };
  }
  const hit = (a, b, g) =>
    a.x < b.x + b.w + g - 1e-6 &&
    b.x < a.x + a.w + g - 1e-6 &&
    a.y < b.y + b.h + g - 1e-6 &&
    b.y < a.y + a.h + g - 1e-6;
  const nPages = () => S.set.reduce((m, i) => Math.max(m, i.pg + 1), 0);
  function compact() {
    const used = [...new Set(S.set.map((i) => i.pg))].sort((a, b) => a - b);
    S.set.forEach((i) => (i.pg = used.indexOf(i.pg)));
  }
  function fits(it) {
    const A = area(S.so),
      s = size(it);
    return s.iw <= A.aw + 1e-6 && s.ih <= A.ah + 1e-6;
  }

  function placeNew(it) {
    const A = area(S.so),
      s = size(it),
      np = nPages();
    for (let pg = 0; pg <= np; pg++) {
      const others = S.set.filter((o) => o !== it && o.pg === pg).map(rectOf);
      const xs = [0, ...others.map((r) => r.x + r.w + GAP)],
        ys = [0, ...others.map((r) => r.y + r.h + GAP)],
        cand = [];
      ys.forEach((y) => xs.forEach((x) => cand.push([x, y])));
      cand.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      for (const [x, y] of cand) {
        if (x + s.iw > A.aw + 1e-6 || y + s.ih > A.ah + 1e-6) continue;
        const r = { x, y, w: s.iw, h: s.ih };
        if (others.every((o) => !hit(o, r, GAP))) {
          it.pg = pg;
          it.x = x;
          it.y = y;
          return true;
        }
      }
    }
    return false;
  }
  function autoLayout(o) {
    S.so = o;
    const A = area(o),
      list = S.set
        .filter(fits)
        .map((it) => ({ it, ...size(it) }))
        .sort((a, b) => b.ih - a.ih || b.iw - a.iw),
      pages = [];
    for (const f of list) {
      let ok = false;
      for (let pi = 0; pi < pages.length && !ok; pi++) {
        const pg = pages[pi];
        for (const sh of pg.sh) {
          if (f.ih <= sh.h + 1e-6 && sh.x + f.iw <= A.aw + 1e-6) {
            Object.assign(f.it, { pg: pi, x: sh.x, y: sh.y });
            sh.x += f.iw + GAP;
            ok = true;
            break;
          }
        }
        if (!ok && pg.y + f.ih <= A.ah + 1e-6) {
          pg.sh.push({ y: pg.y, h: f.ih, x: f.iw + GAP });
          Object.assign(f.it, { pg: pi, x: 0, y: pg.y });
          pg.y += f.ih + GAP;
          ok = true;
        }
      }
      if (!ok) {
        pages.push({ y: f.ih + GAP, sh: [{ y: 0, h: f.ih, x: f.iw + GAP }] });
        Object.assign(f.it, { pg: pages.length - 1, x: 0, y: 0 });
      }
    }
    pages.forEach((pg, pi) => {
      const mw = Math.max(...pg.sh.map((s) => s.x - GAP)),
        ox = Math.max(0, Math.floor((A.aw - mw) / 2));
      S.set.forEach((i) => {
        if (i.pg === pi && fits(i)) i.x += ox;
      });
    });
    S.set
      .filter((i) => !fits(i))
      .forEach((i) => {
        i.pg = pages.length;
        i.x = 0;
        i.y = 0;
      });
    return pages.length;
  }
  function bestLayout() {
    const l = autoLayout("l"),
      p = autoLayout("p");
    if (l < p) autoLayout("l");
  }
  function addItem(name, w, h, c, preset) {
    const t = trimCells(w, h, c);
    if (!t) {
      return false;
    }
    const it = { id: ++S.nid, name, preset, ...t, pg: -1, x: 0, y: 0 };
    if (!fits(it)) {
      return false;
    }
    S.set.push(it);
    if (!placeNew(it)) {
      it.pg = nPages();
      it.x = 0;
      it.y = 0;
    }
    return true;
  }

  function headRows(n, wmm) {
    return Math.max(1, Math.ceil(n / Math.max(1, Math.floor(wmm / 24))));
  }
  function layoutSingle() {
    const p = pitch,
      nc = new Set(S.c.filter((v) => v >= 0)).size;
    const o = [
      ["p", 210, 297],
      ["l", 297, 210],
    ].map(([o, W, H]) => {
      const hh = 14 + headRows(nc, W - 2 * M) * 7,
        cols = Math.floor((W - 2 * M) / p + 1e-6),
        rows = Math.floor((H - 2 * M - hh - HG - RU) / p + 1e-6),
        nx = Math.ceil(S.w / cols),
        ny = Math.ceil(S.h / rows);
      return { o, W, H, hh, cols, rows, nx, ny, n: nx * ny };
    });
    return o[1].n < o[0].n ? o[1] : o[0];
  }

  const bad = new Set();
  for (const a of S.set) {
    const { aw, ah } = area(S.so),
      { iw, ih } = size(a);
    if (a.x < 0 || a.y < 0 || a.x + iw > aw + 1e-6 || a.y + ih > ah + 1e-6)
      bad.add(a.id);
    for (const b of S.set)
      if (a !== b && a.pg === b.pg && hit(rectOf(a), rectOf(b), 0))
        bad.add(a.id);
  }
  return {
    correction,
    pitch,
    M,
    HH,
    LAB,
    HG,
    area,
    size,
    labParts,
    nPages,
    compact,
    autoLayout,
    bestLayout,
    addItem,
    layoutSingle,
    bad,
  };
}
