import { RGB, lum } from "./patterns";
import { printPages } from "./print";
import { layout, MONO, CUT } from "./layout";
// Trim only the outer whitespace. A viewer that fits A4 to a 96% printable
// area can now place this page at 1:1, without scaling the drawing.
export const compactPage = (s) => s.printerScale === 100 && !s.fullPage;
export async function download(
  S,
  group,
  { t, fmt, label, palette: PAL },
  direct = false,
) {
  const {
    pitch,
    correction,
    M,
    HH,
    LAB,
    HG,
    area,
    size,
    labParts,
    nPages,
    layoutSingle,
  } = layout(S, label);
  const compact = !direct && compactPage(S);
  const enc = new TextEncoder(),
    PT = 72 / 25.4,
    PPM = 10,
    FN = MONO,
    // Courier advance width, as a fraction of the font size.
    CW = 0.6,
    f2 = (v) => (Math.round(v * 100) / 100).toString();
  async function deflate(u8) {
    try {
      if (!window.CompressionStream) return null;
      const s = new Blob([u8])
        .stream()
        .pipeThrough(new CompressionStream("deflate"));
      return new Uint8Array(await new Response(s).arrayBuffer());
    } catch {
      return null;
    }
  }
  function circ(x, y, r) {
    const k = 0.5523 * r;
    return `${f2(x + r)} ${f2(y)} m ${f2(x + r)} ${f2(y + k)} ${f2(x + k)} ${f2(y + r)} ${f2(x)} ${f2(y + r)} c ${f2(x - k)} ${f2(y + r)} ${f2(x - r)} ${f2(y + k)} ${f2(x - r)} ${f2(y)} c ${f2(x - r)} ${f2(y - k)} ${f2(x - k)} ${f2(y - r)} ${f2(x)} ${f2(y - r)} c ${f2(x + k)} ${f2(y - r)} ${f2(x + r)} ${f2(y - k)} ${f2(x + r)} ${f2(y)} c h`;
  }
  const rgbf = (rgb, k = 1) =>
    rgb.map((v) => f2(Math.min(255, v * k) / 255)).join(" ");
  async function toJpeg(c) {
    const b = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92));
    return new Uint8Array(await b.arrayBuffer());
  }
  function canvasMM(wmm, hmm) {
    const c = document.createElement("canvas");
    c.width = Math.round(wmm * PPM);
    c.height = Math.round(hmm * PPM);
    const x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    return [c, x];
  }
  function legendOf(parts) {
    const n = new Array(PAL.length).fill(0);
    parts.forEach(({ it, c0, c1, r0, r1 }) => {
      for (let y = r0; y < r1; y++)
        for (let q = c0; q < c1; q++) {
          const v = it.c[y * it.w + q];
          if (v >= 0) n[v]++;
        }
    });
    return PAL.map((p, i) => ({ i, n: n[i] })).filter((e) => e.n);
  }
  async function headImg(wmm, hmm, title, sub, right, leg) {
    const [c, x] = canvasMM(wmm, hmm),
      cw = c.width;
    x.fillStyle = "#111";
    x.font = `700 ${5 * PPM}px ${FN}`;
    x.fillText(title, 0, 5 * PPM);
    const tw = x.measureText(title).width;
    x.font = `400 ${3.3 * PPM}px ${FN}`;
    x.fillStyle = "#444";
    x.fillText("  " + sub, tw, 5 * PPM);
    if (right) {
      x.textAlign = "right";
      x.fillText(right, cw, 5 * PPM);
      x.textAlign = "left";
    }
    x.font = `400 ${3 * PPM}px ${FN}`;
    x.fillText(
      t(
        `Печатайте в масштабе ${fmt(S.printerScale)}%. Длина линейки внизу листа должна быть 10 см.`,
        `Print at ${fmt(S.printerScale)}% scale. The ruler at the bottom should measure 10 cm.`,
      ),
      0,
      10 * PPM,
    );
    const per = Math.max(1, Math.floor(wmm / 24));
    leg.forEach((e, k) => {
      const cx = ((k % per) * 24 + 3) * PPM,
        cy = (14 + Math.floor(k / per) * 7 + 3) * PPM;
      x.fillStyle = PAL[e.i][2];
      x.beginPath();
      x.arc(cx, cy, 2.6 * PPM, 0, 7);
      x.fill();
      x.strokeStyle = "#555";
      x.lineWidth = 2;
      x.stroke();
      x.fillStyle = lum(e.i) > 150 ? "#111" : "#fff";
      x.font = `700 ${2.6 * PPM}px ${FN}`;
      x.textAlign = "center";
      x.fillText(String(e.i + 1), cx, cy + 0.95 * PPM);
      x.textAlign = "left";
      x.fillStyle = "#111";
      x.font = `400 ${2.8 * PPM}px ${FN}`;
      x.fillText(`× ${e.n}`, cx + 3.4 * PPM, cy + 1 * PPM);
      x.fillStyle = "#666";
      x.font = `400 ${2.2 * PPM}px ${FN}`;
      x.fillText(
        PAL[e.i][1].toLowerCase().slice(0, 12),
        cx + 3.4 * PPM,
        cy + 3.6 * PPM,
      );
    });
    if (direct) return { canvas: c, wmm, hmm };
    return { data: await toJpeg(c), w: c.width, h: c.height, wmm, hmm };
  }
  // The pattern's name, on white, where it breaks the top of the cut line.
  async function labImg(it, tw) {
    const wmm = tw + 2 * CUT.NP,
      [c, x] = canvasMM(wmm, LAB),
      [name, dims] = labParts(it),
      base = (LAB / 2 + CUT.LF * 0.36) * PPM;
    x.fillStyle = "#222";
    x.font = `600 ${CUT.LF * PPM}px ${FN}`;
    x.fillText(name, CUT.NP * PPM, base);
    const nw = x.measureText(name).width;
    x.fillStyle = "#8a8f8c";
    x.font = `400 ${CUT.LF * PPM}px ${FN}`;
    x.fillText(dims, CUT.NP * PPM + nw, base);
    if (direct) return { canvas: c, wmm, hmm: LAB };
    return { data: await toJpeg(c), w: c.width, h: c.height, wmm, hmm: LAB };
  }
  function beadOps(it, c0, c1, r0, r1, gx, gy, H) {
    const p = pitch,
      Y = (mm) => (H - mm) * PT,
      X = (mm) => mm * PT,
      R = p * 0.47 * PT,
      hole = p * 0.16 * PT,
      fs = p * 0.5 * PT;
    let o = "";
    for (let y = r0; y < r1; y++)
      for (let q = c0; q < c1; q++) {
        const v = it.c[y * it.w + q],
          cx = X(gx + (q - c0 + 0.5) * p),
          cy = Y(gy + (y - r0 + 0.5) * p);
        if (direct) {
          const x = cx / PT,
            row = H - cy / PT;
          if (v < 0 && !S.empty) continue;
          const empty = v < 0;
          o += `<circle cx="${x}" cy="${row}" r="${p * (empty ? 0.42 : 0.47)}" fill="${empty ? "none" : PAL[v][2]}" stroke="${empty ? "#ccd1cf" : "#555"}" stroke-width=".15"/>`;
          if (!empty)
            o += S.nums
              ? `<text x="${x}" y="${row + p * 0.18}" text-anchor="middle" font-size="${p * 0.5}" fill="${lum(v) > 150 ? "black" : "white"}">${Number(v) + 1}</text>`
              : `<circle cx="${x}" cy="${row}" r="${p * 0.16}" fill="white"/>`;
          continue;
        }
        if (v < 0) {
          if (S.empty)
            o += `0.8 0.82 0.81 RG 0.3 w ${circ(cx, cy, p * 0.42 * PT)} S\n`;
          continue;
        }
        o +=
          lum(v) > 200
            ? `${rgbf(RGB[v], 0.97)} rg 0.42 0.42 0.42 RG 0.7 w ${circ(cx, cy, R)} B\n`
            : `${rgbf(RGB[v])} rg ${rgbf(RGB[v], 0.7)} RG 0.4 w ${circ(cx, cy, R)} B\n`;
        if (S.nums) {
          const t = String(v + 1),
            tw = t.length * CW * fs,
            lc = lum(v) > 150 ? "0 0 0" : "1 1 1";
          o += `BT /F1 ${f2(fs)} Tf ${lc} rg ${f2(cx - tw / 2)} ${f2(cy - fs * 0.36)} Td (${t}) Tj ET\n`;
        } else o += `1 1 1 rg ${circ(cx, cy, hole)} f\n`;
      }
    return o;
  }
  function rulerOps(W, H) {
    const X = (mm) => mm * PT,
      Y = (mm) => (H - mm) * PT,
      ry = H - M - 2;
    const end = M + 100 * correction;
    if (direct) {
      let d = `M${M} ${ry}H${end}`;
      for (let i = 0; i <= 100; i++)
        d += `M${M + i * correction} ${ry}v-${i % 10 === 0 ? 3 : i % 5 === 0 ? 2 : 1.1}`;
      return `<path d="${d}" stroke="black" stroke-width=".15"/><text x="${end + 2}" y="${ry}" font-size="2.5">100 mm</text>`;
    }
    let o = `0 0 0 RG 0.5 w ${f2(X(M))} ${f2(Y(ry))} m ${f2(X(end))} ${f2(Y(ry))} l S\n`;
    for (let i = 0; i <= 100; i++) {
      const t = i % 10 === 0 ? 3 : i % 5 === 0 ? 2 : 1.1;
      o += `${i % 10 === 0 ? "0.5" : "0.25"} w ${f2(X(M + i * correction))} ${f2(Y(ry))} m ${f2(X(M + i * correction))} ${f2(Y(ry - t))} l S\n`;
    }
    o += `0 0 0 rg BT /F1 7 Tf ${f2(X(end + 2))} ${f2(Y(ry) - 1)} Td (100 mm) Tj ET\n`;
    o += `0.4 0.4 0.4 rg BT /F1 6 Tf ${f2(X(W - M) - 90)} ${f2(Y(ry) - 1)} Td (${f2(S.pitch)} mm / bead) Tj ET\n`;
    return o;
  }
  // A subtle dotted line to cut along, with rounded corners and an opening
  // in the top edge from g0 to g1 for the name.
  function cutOps(x, y, w, h, g0, g1, H) {
    const r = CUT.R,
      k = 0.5523 * r,
      R = x + w,
      B = y + h,
      path = [
        ["M", g1, y],
        ["L", R - r, y],
        ["C", R - r + k, y, R, y + r - k, R, y + r],
        ["L", R, B - r],
        ["C", R, B - r + k, R - r + k, B, R - r, B],
        ["L", x + r, B],
        ["C", x + r - k, B, x, B - r + k, x, B - r],
        ["L", x, y + r],
        ["C", x, y + r - k, x + r - k, y, x + r, y],
        ["L", g0, y],
      ];
    if (direct)
      return `<path d="${path.map(([op, ...v]) => op + v.map(f2).join(" ")).join("")}" fill="none" stroke="#a3aaa6" stroke-width=".3" stroke-linecap="round" stroke-dasharray="0 1.2"/>`;
    const op = { M: "m", L: "l", C: "c" };
    let o = `q 0.64 0.67 0.65 RG 0.85 w 1 J [0 3.4] 0 d\n`;
    for (const [c, ...v] of path) {
      const pts = [];
      for (let i = 0; i < v.length; i += 2)
        pts.push(f2(v[i] * PT), f2((H - v[i + 1]) * PT));
      o += `${pts.join(" ")} ${op[c]}\n`;
    }
    return o + "S Q\n";
  }
  async function writePDF(pages) {
    const objs = [],
      add = (x) => (objs.push(x), objs.length),
      cat = add(null),
      pid = add(null),
      font = add([
        "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
      ]),
      kids = [];
    for (const pg of pages) {
      const names = [];
      const inset = compact ? 0.02 : 0;
      const width = pg.W * PT,
        height = pg.H * PT;
      const pageWidth = f2(width * (1 - 2 * inset)),
        pageHeight = f2(height * (1 - 2 * inset));
      // Translate into the smaller MediaBox with an identity scale.
      let pre = compact
        ? `1 0 0 1 ${f2(-width * inset)} ${f2(-height * inset)} cm\n`
        : "";
      pg.imgs.forEach((im, k) => {
        const id = add([
          `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n`,
          im.data,
          "\nendstream",
        ]);
        names.push(`/Im${k} ${id} 0 R`);
        pre += `q ${f2(im.wmm * PT)} 0 0 ${f2(im.hmm * PT)} ${f2(im.xmm * PT)} ${f2((pg.H - im.ymm - im.hmm) * PT)} cm /Im${k} Do Q\n`;
      });
      const raw = enc.encode(pre + pg.ops),
        z = await deflate(raw),
        body = z || raw;
      const ct = add([
        `<< /Length ${body.length}${z ? " /Filter /FlateDecode" : ""} >>\nstream\n`,
        body,
        "\nendstream",
      ]);
      kids.push(
        add([
          `<< /Type /Page /Parent ${pid} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${font} 0 R >> /XObject << ${names.join(" ")} >> >> /Contents ${ct} 0 R >>`,
        ]),
      );
    }
    objs[cat - 1] = [
      `<< /Type /Catalog /Pages ${pid} 0 R /ViewerPreferences << /PrintScaling /None >> >>`,
    ];
    objs[pid - 1] = [
      `<< /Type /Pages /Kids [${kids.map((k) => k + " 0 R").join(" ")}] /Count ${kids.length} >>`,
    ];
    const chunks = [],
      offs = [];
    let off = 0;
    const push = (x) => {
      const u = typeof x === "string" ? enc.encode(x) : x;
      chunks.push(u);
      off += u.length;
    };
    push("%PDF-1.6\n");
    push(new Uint8Array([37, 226, 227, 207, 211, 10]));
    objs.forEach((parts, i) => {
      offs.push(off);
      push(`${i + 1} 0 obj\n`);
      parts.forEach(push);
      push("\nendobj\n");
    });
    const xr = off;
    push(
      `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` +
        offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join(""),
    );
    push(
      `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${xr}\n%%EOF\n`,
    );
    return new Blob(chunks, { type: "application/pdf" });
  }

  async function buildSingle() {
    const L = layoutSingle(),
      p = pitch,
      it = { c: S.c, w: S.w, h: S.h },
      cw = Math.ceil(S.w / L.nx),
      rh = Math.ceil(S.h / L.ny),
      pages = [];
    let k = 0;
    const leg = legendOf([{ it, c0: 0, c1: S.w, r0: 0, r1: S.h }]),
      sub = `${S.w} × ${S.h} ${t("бусин", "beads")} · ${fmt((S.w * S.pitch) / 10)} × ${fmt((S.h * S.pitch) / 10)} ${t("см", "cm")} · ${t("шаг", "pitch")} ${fmt(S.pitch)} ${t("мм", "mm")}`;
    for (let ty = 0; ty < L.ny; ty++)
      for (let tx = 0; tx < L.nx; tx++) {
        k++;
        const c0 = tx * cw,
          c1 = Math.min(S.w, c0 + cw),
          r0 = ty * rh,
          r1 = Math.min(S.h, r0 + rh),
          H = L.H;
        const head = await headImg(
          L.W - 2 * M,
          L.hh,
          label(S),
          sub,
          L.n > 1
            ? `${t("Лист", "Sheet")} ${k} ${t("из", "of")} ${L.n} · ${t("колонки", "columns")} ${c0 + 1}–${c1} · ${t("ряды", "rows")} ${r0 + 1}–${r1}`
            : "",
          leg,
        );
        const gx = (L.W - (c1 - c0) * p) / 2,
          gy = M + L.hh + HG,
          X = (mm) => mm * PT,
          Y = (mm) => (H - mm) * PT,
          ns = 5;
        let o =
          beadOps(it, c0, c1, r0, r1, gx, gy, H) +
          (direct ? "" : `0.45 0.45 0.45 rg\n`);
        for (let q = c0; q < c1; q++)
          if ((q + 1) % 5 === 0) {
            const t = String(q + 1),
              cx = X(gx + (q - c0 + 0.5) * p);
            if (direct) {
              o += `<text x="${cx / PT}" y="${gy - 0.5}" font-size="1.75" text-anchor="middle">${t}</text>`;
              continue;
            }
            o += `BT /F1 ${ns} Tf ${f2(cx - (t.length * CW * ns) / 2)} ${f2(Y(gy) + 1.2)} Td (${t}) Tj ET\n`;
          }
        for (let y = r0; y < r1; y++)
          if ((y + 1) % 5 === 0) {
            const t = String(y + 1),
              cy = Y(gy + (y - r0 + 0.5) * p);
            if (direct) {
              o += `<text x="${gx - 0.5}" y="${H - cy / PT + 0.6}" font-size="1.75" text-anchor="end">${t}</text>`;
              continue;
            }
            const space = X(gx - (compact ? L.W * 0.02 : 0));
            const rowFont = Math.min(ns, (space - 1.5) / (t.length * CW));
            o += `BT /F1 ${f2(rowFont)} Tf ${f2(X(gx) - t.length * CW * rowFont - 1.5)} ${f2(cy - rowFont * 0.36)} Td (${t}) Tj ET\n`;
          }
        o += rulerOps(L.W, H);
        head.xmm = M;
        head.ymm = M;
        pages.push({ W: L.W, H, ops: o, imgs: [head] });
      }
    return pages;
  }

  async function buildSet() {
    const A = area(S.so),
      n = nPages(),
      pages = [];
    for (let pg = 0; pg < n; pg++) {
      const items = S.set.filter((i) => i.pg === pg),
        parts = items.map((it) => ({ it, c0: 0, c1: it.w, r0: 0, r1: it.h }));
      const head = await headImg(
        A.aw,
        HH,
        t("Схемы мозаик", "Bead patterns"),
        `${items.length} ${t("шт.", "pcs")} · ${t("шаг", "pitch")} ${fmt(S.pitch)} ${t("мм", "mm")}`,
        n > 1 ? `${t("Лист", "Sheet")} ${pg + 1} ${t("из", "of")} ${n}` : "",
        legendOf(parts),
      );
      head.xmm = M;
      head.ymm = M;
      const imgs = [head];
      let o = "";
      for (const it of items) {
        const s = size(it),
          x = A.ax + it.x,
          y = A.ay + it.y,
          g0 = x + CUT.NX - CUT.NP,
          lab = await labImg(it, s.tw);
        lab.xmm = g0;
        lab.ymm = y;
        imgs.push(lab);
        o += cutOps(
          x,
          y + LAB / 2,
          s.iw,
          s.ih - LAB / 2,
          g0,
          g0 + lab.wmm,
          A.H,
        );
        o += beadOps(it, 0, it.w, 0, it.h, x + CUT.PAD, y + LAB, A.H);
      }
      o += rulerOps(A.W, A.H);
      pages.push({ W: A.W, H: A.H, ops: o, imgs });
    }
    return pages;
  }

  const pages = await (group ? buildSet() : buildSingle());
  if (direct) return printPages(pages);
  const blob = await writePDF(pages);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download =
    (group ? t("Лист мозаик", "Pattern sheets") : label(S)).replace(
      /[\\/:*?"<>|]/g,
      "",
    ) + (compact ? ` — A4.pdf` : ` — A4 ${fmt(S.printerScale)}%.pdf`);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
