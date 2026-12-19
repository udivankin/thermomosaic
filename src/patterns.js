const PAL = [
  ["W", "Белый", "#f4f4ef"],
  ["K", "Чёрный", "#222224"],
  ["S", "Серый", "#9b9ea3"],
  ["R", "Красный", "#d32f2f"],
  ["P", "Розовый", "#f39ab9"],
  ["O", "Оранжевый", "#f58a1f"],
  ["Y", "Жёлтый", "#f7cd1b"],
  ["T", "Бежевый", "#e9c59a"],
  ["Q", "Светло-коричневый", "#b8763e"],
  ["N", "Коричневый", "#6e4226"],
  ["E", "Салатовый", "#94cf4c"],
  ["G", "Зелёный", "#1e9447"],
  ["L", "Голубой", "#6ec6ee"],
  ["B", "Синий", "#2160c4"],
  ["V", "Фиолетовый", "#7e4db5"],
];

const RGB = PAL.map((p) =>
  [1, 3, 5].map((i) => parseInt(p[2].substr(i, 2), 16)),
);

function loadImg(src) {
  return new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error(src));
    i.src = src;
  });
}
async function loadPresets() {
  const r = await fetch("patterns/patterns.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("patterns.json: " + r.status);
  const list = await r.json(),
    cv = document.createElement("canvas"),
    x = cv.getContext("2d", { willReadFrequently: true });
  const imgs = await Promise.all(
    list.map((e) =>
      loadImg(
        "patterns/" + e.file.split("/").map(encodeURIComponent).join("/"),
      ).catch(() => null),
    ),
  );
  const PRESETS = [];
  list.forEach((e, i) => {
    const im = imgs[i];
    if (!im || !im.width) return;
    const w = im.width,
      h = im.height;
    cv.width = w;
    cv.height = h;
    x.clearRect(0, 0, w, h);
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, w, h).data,
      c = new Array(w * h).fill(-1);
    for (let k = 0; k < w * h; k++)
      if (d[k * 4 + 3] >= 128)
        c[k] = nearest(d[k * 4], d[k * 4 + 1], d[k * 4 + 2]);
    PRESETS.push({
      g: e.group || "Без группы",
      n: e.name || e.file.replace(/^.*\/|\.png$/g, ""),
      w,
      h,
      c,
    });
  });
  const picks = [
    "Махаон",
    "Закат у озера",
    "Лягушка на листе",
    "Лотос",
    "Тигр",
    "Фудзи весной",
    "Полярная сова",
    "Маяк и парус",
    "Земляника",
    "Лунная моль",
    "Лисья маска",
    "Северное сияние",
  ];
  const rank = (p) => (picks.includes(p.n) ? picks.indexOf(p.n) : picks.length);
  return PRESETS.map((p, id) => ({
    ...p,
    id,
    thumb: thumbCells(p.w, p.h, p.c),
  })).sort((a, b) => rank(a) - rank(b));
}
function parse(p, pad) {
  const w = p.w + 2 * pad,
    h = p.h + 2 * pad,
    c = new Array(w * h).fill(-1);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) c[(y + pad) * w + x + pad] = p.c[y * p.w + x];
  return { w, h, c };
}

function shade(hex, k) {
  const v = [1, 3, 5].map((i) =>
    Math.round(parseInt(hex.substr(i, 2), 16) * k),
  );
  return `rgb(${v})`;
}
function lum(i) {
  const [r, g, b] = RGB[i];
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

const sprites = new Map();
function sprite(v) {
  if (sprites.has(v)) return sprites.get(v);
  const tile = document.createElement("canvas");
  tile.width = tile.height = 96;
  const ctx = tile.getContext("2d");
  function circle(r, color, y = 48) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(48, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (v < 0) {
    circle(13, "#e1dee6", 51);
    circle(12, "#eae8ef", 47);
    circle(8, "#f5f4f7", 45);
  } else {
    const c = PAL[v][2],
      face = ctx.createLinearGradient(22, 4, 70, 89);
    face.addColorStop(0, shade(c, 1.14));
    face.addColorStop(0.5, c);
    face.addColorStop(1, shade(c, 0.84));
    circle(45, "#25193523", 51);
    circle(45, shade(c, 0.68), 49);
    circle(44, face, 46);
    ctx.strokeStyle = "#ffffff66";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(48, 46, 41, 3.55, 5.15);
    ctx.stroke();
    circle(17, "#ffffff50", 48);
    circle(16, shade(c, 0.46), 46);
    circle(12, shade(c, 0.7), 50);
    circle(10, "#fcf9ffac", 52);
  }
  sprites.set(v, tile);
  return tile;
}

function thumbCells(w, h, c, s = 8) {
  const cn = document.createElement("canvas");
  cn.width = w * s;
  cn.height = h * s;
  const x = cn.getContext("2d");
  c.forEach((v, i) => {
    if (v < 0) return;
    const q = i % w,
      y = (i - q) / w,
      hex = PAL[v][2];
    x.fillStyle = hex;
    x.strokeStyle = shade(hex, 0.7);
    x.lineWidth = 0.8;
    x.beginPath();
    x.arc((q + 0.5) * s, (y + 0.5) * s, s * 0.47, 0, 7);
    x.fill();
    x.stroke();
    x.fillStyle = "rgba(0,0,0,.18)";
    x.beginPath();
    x.arc((q + 0.5) * s, (y + 0.5) * s, s * 0.15, 0, 7);
    x.fill();
  });
  return cn.toDataURL();
}

function nearest(r, g, b) {
  let bi = 0,
    bd = 1e9;
  RGB.forEach(([R, G, B], i) => {
    const rm = (r + R) / 2,
      dr = r - R,
      dg = g - G,
      db = b - B,
      d =
        (2 + rm / 256) * dr * dr +
        4 * dg * dg +
        (2 + (255 - rm) / 256) * db * db;
    if (d < bd) {
      bd = d;
      bi = i;
    }
  });
  return bi;
}

function trimCells(w, h, c) {
  let x0 = w,
    y0 = h,
    x1 = -1,
    y1 = -1;
  c.forEach((v, i) => {
    if (v < 0) return;
    const x = i % w,
      y = (i - x) / w;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  });
  if (x1 < 0) return null;
  const o = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) o.push(c[y * w + x]);
  return { w: x1 - x0 + 1, h: y1 - y0 + 1, c: o };
}

function resize(S, w, h) {
  w = Math.max(1, Math.min(120, w | 0));
  h = Math.max(1, Math.min(120, h | 0));
  const ox = Math.floor((w - S.w) / 2),
    oy = Math.floor((h - S.h) / 2),
    c = new Array(w * h).fill(-1);
  for (let y = 0; y < S.h; y++)
    for (let x = 0; x < S.w; x++) {
      const X = x + ox,
        Y = y + oy;
      if (X >= 0 && Y >= 0 && X < w && Y < h) c[Y * w + X] = S.c[y * S.w + x];
    }
  return { w, h, c };
}

export {
  PAL,
  RGB,
  loadPresets,
  parse,
  sprite,
  thumbCells,
  nearest,
  lum,
  trimCells,
  resize,
};
