import { test } from "bun:test";
import assert from "node:assert/strict";
import grid from "../src/bead-grid";
import { RGB as palette } from "../src/patterns";
function board(w, h, paint) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      data.set([...paint(x + 0.5, y + 0.5), 255], 4 * (y * w + x));
    }
  return { data, width: w, height: h };
}
const corners = (x, y, w, h) => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];

test("the projective transform lands on all four corners", () => {
  const points = [
    { x: 14, y: 4 },
    { x: 280, y: 35 },
    { x: 275, y: 218 },
    { x: 3, y: 234 },
  ];
  const project = grid.project(points);
  corners(0, 0, 1, 1).forEach(({ x, y }, i) => {
    const p = project(x, y);
    assert(Math.hypot(p.x - points[i].x, p.y - points[i].y) < 1e-6);
  });
});

test("a chart has independent pitches, borders and flat colors", () => {
  const image = board(240, 198, (x, y) =>
    x % 20 < 2 || y % 18 < 2 ? [32, 32, 32] : palette[3],
  );
  const match = grid.detect(image, { x: 0, y: 0, w: 240, h: 198 });
  assert.equal(match.cols, 12);
  assert.equal(match.rows, 11);
});

test("rim sampling keeps the white beads but excludes the white background", () => {
  const image = board(240, 200, (x, y) => {
    const d = Math.hypot((x % 20) - 10, (y % 20) - 10);
    if (x < 20 || y < 20 || x > 220 || y > 180 || d > 9) return [255, 255, 255];
    if (d < 3.5) return [45, 45, 45];
    return palette[x < 120 ? 0 : 3];
  });
  const match = grid.detect(image, { x: 0, y: 0, w: 240, h: 200 });
  assert.equal(match.cols, 12);
  assert.equal(match.rows, 10);
  const cells = grid.features(
    image,
    corners(match.x, match.y, match.w, match.h),
    12,
    10,
  );
  const { colors } = grid.classify(cells, 12, palette, 33, new Map(), false);
  assert.equal(colors.filter((v) => v === 0).length, 40);
  assert.equal(colors.filter((v) => v === 3).length, 40);
  assert.equal(colors.filter((v) => v === -1).length, 40);
  const changes = new Map([[13, 7]]);
  assert.equal(
    grid.classify(cells, 12, palette, 33, changes, true).colors[14],
    7,
  );
  assert.equal(
    grid.classify(cells, 12, palette, 33, changes, false).colors[14],
    0,
  );
});

test("flat images give no grid estimate", () => {
  assert.equal(
    grid.detect(
      board(160, 160, () => palette[0]),
      { x: 0, y: 0, w: 160, h: 160 },
    ),
    null,
  );
});

test("the photo detector recovers a rotated field from dark holes", () => {
  const angle = 0.23,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const image = board(400, 340, (x, y) => {
    const u = (x - 200) * c + (y - 170) * s + 120,
      v = -(x - 200) * s + (y - 170) * c + 100;
    if (u < 0 || u >= 240 || v < 0 || v >= 200) return [145, 146, 147];
    const d = Math.hypot((u % 20) - 10, (v % 20) - 10);
    if (d < 3.6) return [25, 25, 25];
    return d < 9 ? palette[5] : [135, 135, 135];
  });
  const result = grid.detectPhoto(image, { x: 0, y: 0, w: 400, h: 340 });
  assert(result);
  assert.equal(result.cols, 12);
  assert.equal(result.rows, 10);
  const f = grid.features(image, result.quad, result.cols, result.rows);
  const { colors } = grid.classify(f, 12, palette, 33, new Map(), false, true);
  assert(colors.every((v) => v === 5));
});

test("printed white squares on plain white paper retain their borders", () => {
  const image = board(240, 200, (x, y) => {
    if (
      x >= 60 &&
      x < 180 &&
      y >= 60 &&
      y < 140 &&
      (x % 20 < 2 || y % 20 < 2 || x % 20 > 18 || y % 20 > 18)
    )
      return [45, 45, 45];
    return [255, 255, 255];
  });
  const cells = grid.features(image, corners(0, 0, 240, 200), 12, 10);
  const { colors } = grid.classify(cells, 12, palette, 33, new Map(), false);
  assert.equal(colors.filter((v) => v === 0).length, 24);
});
