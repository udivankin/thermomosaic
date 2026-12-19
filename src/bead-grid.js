// Coordinates are in source pixels. The quadrilateral follows the outside
// edges of the cells so that changing the count keeps the same crop.
const BeadGrid = (() => {
  function project([a, b, c, d]) {
    const dx = b.x - c.x,
      dy = b.y - c.y,
      ex = d.x - c.x,
      ey = d.y - c.y;
    const px = a.x - b.x + c.x - d.x,
      py = a.y - b.y + c.y - d.y;
    const det = dx * ey - dy * ex,
      g = (px * ey - py * ex) / det,
      h = (dx * py - dy * px) / det;
    return (u, v) => {
      const w = 1 + g * u + h * v;
      return {
        x: (a.x * (1 - u - v) + b.x * (1 + g) * u + d.x * (1 + h) * v) / w,
        y: (a.y * (1 - u - v) + b.y * (1 + g) * u + d.y * (1 + h) * v) / w,
      };
    };
  }

  // Periodic edges line up in a projection, whereas the subject's silhouette
  // varies slowly. Search fractional frequencies to retain subpixel spacing.
  function period(signal) {
    const n = signal.length;
    const total = signal.reduce((a, b) => a + b, 0);
    if (n < 15 || total < 1) return null;
    const peaks = [];
    for (let k = 3; k <= Math.min(135, n / 4); k += 0.125) {
      const angle = (2 * Math.PI * k) / n;
      let real = 0,
        imag = 0;
      for (let j = 0; j < n; j++) {
        const v = signal[j] - total / n;
        real += v * Math.cos(j * angle);
        imag += v * Math.sin(j * angle);
      }
      peaks.push({
        pitch: n / k,
        score: Math.hypot(real, imag) / total,
        phase: Math.atan2(imag, real) / angle + 1,
      });
    }
    const local = peaks.filter(
      (p, i) =>
        p.score >= (peaks[i - 1]?.score || 0) &&
        p.score >= (peaks[i + 1]?.score || 0),
    );
    return local.sort((a, b) => b.score - a.score).slice(0, 8);
  }

  function detect(image, box) {
    const { width: stride, data } = image;
    const { x, y, w, h } = box;
    const xs = new Float64Array(w - 1),
      ys = new Float64Array(h - 1);
    const edge = (i, j) =>
      Math.max(
        Math.abs(data[i] - data[j]),
        Math.abs(data[i + 1] - data[j + 1]),
        Math.abs(data[i + 2] - data[j + 2]),
        Math.abs(data[i + 3] - data[j + 3]),
      );
    for (let row = 0; row < h - 1; row++) {
      for (
        let col = 0, i = ((y + row) * stride + x) * 4;
        col < w - 1;
        col++, i += 4
      ) {
        xs[col] += edge(i, i + 4);
        ys[row] += edge(i, i + 4 * stride);
      }
    }
    const horizontal = period(xs),
      vertical = period(ys);
    if (!horizontal || !vertical) return null;
    let best;
    for (const a of horizontal)
      for (const b of vertical) {
        const ratio = Math.abs(Math.log(a.pitch / b.pitch));

        const cycles = Math.min(w / a.pitch, h / b.pitch);
        const score =
          Math.sqrt(a.score * b.score) *
          Math.exp(-ratio * 1.7) *
          Math.min(1, cycles / 8);
        if (!best || score > best.score) best = { a, b, score };
      }
    if (!best || best.score < 0.075) return null;
    // Holes and cell boundaries may give two peaks per bead.
    const double = (list, p) =>
      list.find(
        (q) =>
          Math.abs(q.pitch / p.pitch - 2) < 0.05 && q.score > p.score * 0.67,
      );
    const ax = double(horizontal, best.a),
      ay = double(vertical, best.b);
    if (ax && ay) {
      best.a = ax;
      best.b = ay;
    }
    function axis(p, length, origin, limit) {
      let offset = p.phase - Math.round(p.phase / p.pitch) * p.pitch;
      if (origin + offset < -0.16 * p.pitch) offset += p.pitch;
      let count = Math.round((length - offset) / p.pitch);
      if (origin + offset + count * p.pitch > limit + 0.16 * p.pitch) count--;
      if (count < 2 || count > 120) return null;
      const start = Math.max(-origin, offset),
        end = Math.min(limit - origin, offset + count * p.pitch);
      return { start, end, count };
    }
    // An annular bead has several high-contrast edges per period.
    // Two consecutive strong harmonics can reveal a missing fundamental.
    function recover(list, peak) {
      for (let n = 4; n >= 2; n--) {
        const other = list.find(
          (q) =>
            Math.abs(q.pitch / peak.pitch - n / (n - 1)) < 0.025 &&
            q.score > peak.score * 0.52,
        );
        if (!other) continue;
        const pitch = (n * peak.pitch + (n - 1) * other.pitch) / 2;
        if (pitch > peak.pitch * 4.15) continue;
        const phase =
          (other.phase / other.pitch - peak.phase / peak.pitch + 0.5) * pitch;
        return { pitch, phase };
      }
    }
    const a0 = recover(horizontal, best.a),
      b0 = recover(vertical, best.b);
    if (a0 && b0 && Math.abs(a0.pitch / b0.pitch - 1) < 0.1) {
      best.a = a0;
      best.b = b0;
    }
    const a = axis(best.a, w, x, image.width),
      b = axis(best.b, h, y, image.height);
    if (!a || !b) return null;
    return {
      x: x + a.start,
      y: y + b.start,
      w: a.end - a.start,
      h: b.end - b.start,
      cols: a.count,
      rows: b.count,
      score: best.score,
    };
  }

  const ring = [];
  for (const r of [0.235, 0.34])
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * i) / 6;
      ring.push([r * Math.cos(angle), r * Math.sin(angle)]);
    }
  const middle = [
    [0, 0],
    [0.09, 0],
    [-0.09, 0],
    [0, 0.09],
    [0, -0.09],
  ];
  const median = (values) => values.sort((a, b) => a - b)[values.length >> 1];
  function features(image, corners, cols, rows) {
    const map = project(corners),
      { data, width, height } = image;
    const cells = [];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        function pixel([u, v]) {
          const p = map((x + 0.5 + u) / cols, (y + 0.5 + v) / rows);
          const j = Math.min(width - 1, Math.max(0, Math.floor(p.x)));
          const k = Math.min(height - 1, Math.max(0, Math.floor(p.y)));
          return (k * width + j) * 4;
        }
        const rim = ring.map(pixel),
          center = middle.map(pixel);
        const color = [0, 1, 2].map((ch) =>
          median(rim.map((i) => data[i + ch])),
        );
        let contrast = 0,
          texture = 0;
        for (let ch = 0; ch < 3; ch++) {
          contrast +=
            color[ch] -
            center.reduce((a, i) => a + data[i + ch], 0) / center.length;
          texture += Math.sqrt(
            rim.reduce((a, i) => a + (color[ch] - data[i + ch]) ** 2, 0) /
              rim.length,
          );
        }
        // A printed white cell may be distinguishable from paper only by
        // its four dark borders. Sample a narrow band around each edge.
        let borders = 0;
        for (const [a, b] of [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ]) {
          let dark = 0;
          for (const t of [-0.24, 0, 0.24]) {
            const value = Math.min(
              ...[0.43, 0.47, 0.5, 0.53, 0.57].map((r) => {
                const i = pixel([r * a + t * b, r * b - t * a]);
                return (data[i] + data[i + 1] + data[i + 2]) / 3;
              }),
            );
            if (value < 145) dark++;
          }
          if (dark >= 2) borders++;
        }
        cells.push({
          color,
          borders,
          contrast: contrast / 3,
          texture: texture / 3,
          alpha: median(rim.map((i) => data[i + 3])),
        });
      }
    return cells;
  }

  function distance(a, b) {
    return Math.hypot(
      ...a.color.map((v, i) => v - b.color[i]),
      1.6 * (a.contrast - b.contrast),
      a.texture - b.texture,
    );
  }

  // Estimate the backdrop from the most common rim color at the perimeter.
  function background(cells, cols) {
    const groups = new Map();
    let blankEdges = 0;
    cells.forEach((f, i) => {
      const perimeter =
        i < cols ||
        i >= cells.length - cols ||
        i % cols === 0 ||
        i % cols === cols - 1;
      if (perimeter && f.borders < 2 && Math.min(...f.color) > 225)
        blankEdges++;
      if (!perimeter && f.borders < 4) return;
      if (f.alpha < 128 || Math.abs(f.contrast) > 18) return;
      const key = f.color.map((v) => Math.round(v / 32)).join();
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(f);
    });
    const [group] = [...groups.values()].sort((a, b) => b.length - a.length);
    if (!group || group.length < (cols + cells.length / cols) * 0.38)
      return null;
    return {
      color: [0, 1, 2].map((i) => median(group.map((f) => f.color[i]))),
      contrast: 0,
      texture: 0,
      paper: blankEdges > (cols + cells.length / cols) * 0.7,
    };
  }

  function classify(
    cells,
    cols,
    palette,
    threshold,
    edits,
    link,
    photo = false,
  ) {
    const bg = threshold > 0 && !photo && background(cells, cols);
    const uncertain = new Set(),
      samples = link ? [...edits] : [];
    const colors = cells.map((f, i) => {
      if (edits.has(i)) return edits.get(i);
      if (f.alpha < 128) return -1;
      let match = Infinity,
        label;
      for (const [j, key] of samples) {
        const d = distance(f, cells[j]);
        if (d < match) {
          match = d;
          label = key;
        }
      }
      if (match < 34) return label;
      if (photo && threshold) {
        const signal = f.contrast - threshold * 0.46;
        if (Math.abs(signal) < 6) uncertain.add(i);
        if (signal < 0) return -1;
      }
      if (bg) {
        // Soft cast shadows darken the backdrop without adding a hole.
        const delta = f.color.map((v, k) => v - bg.color[k]);
        const shade = Math.min(
          0,
          Math.max(-65, delta.reduce((a, b) => a + b) / 3),
        );
        const difference = Math.hypot(
          ...delta.map((v) => v - shade),
          shade * 0.3,
          1.6 * f.contrast,
          f.texture * 0.5,
        );
        if (Math.abs(difference - threshold) < 7) uncertain.add(i);
        if (difference < threshold) {
          if (bg.paper && f.borders === 4 && Math.min(...f.color) > 225)
            return 0;
          return -1;
        }
      }
      const [r, g, b] = f.color;
      let best = Infinity,
        second = Infinity,
        index = 0;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const green = g > r + 16 && g > b + 15 && g < 150;
      const red =
        r > g * 1.9 &&
        r > b * 1.9 &&
        r > 125 &&
        (g < 85 || Math.abs(b - g) < 20);
      const gray = sat < 15;
      palette.forEach(([R, G, B], j) => {
        const neutral = j < 3 && sat > 40;
        const wrongHue =
          (gray && j > 2) ||
          (green && j !== 11 && j !== 10) ||
          (red && j !== 3);
        const blueShift = b > r && b > g && (g - r) * (G - R) < 0;
        const d = Math.hypot(
          r - R,
          1.25 * (g - G),
          b - B,
          neutral ? 1.8 * sat : 0,
          blueShift ? 1.5 * sat : 0,
          wrongHue ? 110 : 0,
        );
        if (d < best) {
          second = best;
          best = d;
          index = j;
        } else if (d < second) second = d;
      });
      if (second - best < 9 || best > 100) uncertain.add(i);
      return index;
    });
    return { colors, uncertain };
  }
  // Re-run detection along the axes chosen by the user, including rotated
  // or foreshortened faces. Map the refined crop back to the original.
  function detectInside(image, points) {
    const map = project(points);
    const length = (a, b) =>
      Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y);
    const w = Math.round((length(0, 1) + length(2, 3)) / 2);
    const h = Math.round((length(1, 2) + length(3, 0)) / 2);
    if (w < 15 || h < 15) return null;
    const data = new Uint32Array(w * h),
      source = new Uint32Array(
        image.data.buffer,
        image.data.byteOffset,
        image.data.length / 4,
      );
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const p = map((x + 0.5) / w, (y + 0.5) / h);
        data[y * w + x] =
          source[
            Math.max(0, Math.min(image.height - 1, Math.floor(p.y))) *
              image.width +
              Math.max(0, Math.min(image.width - 1, Math.floor(p.x)))
          ];
      }
    const match = detect(
      { width: w, height: h, data: new Uint8ClampedArray(data.buffer) },
      { x: 0, y: 0, w, h },
    );
    if (!match) return null;
    const u = match.x / w,
      v = match.y / h,
      r = u + match.w / w,
      b = v + match.h / h;
    return {
      cols: match.cols,
      rows: match.rows,
      quad: [map(u, v), map(r, v), map(r, b), map(u, b)],
    };
  }
  // On a tilted pegboard the edges do not share image rows. Find dark
  // holes surrounded by a brighter rim, then follow repeated neighbor vectors.
  function holes(image, box) {
    const step = Math.max(1, Math.ceil(Math.max(box.w, box.h) / 1100));
    const w = Math.floor(box.w / step),
      h = Math.floor(box.h / step);
    const gray = new Uint8Array(w * h),
      score = new Float32Array(w * h),
      radii = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = ((box.y + y * step) * image.width + box.x + x * step) * 4;
        gray[y * w + x] =
          (image.data[i] + image.data[i + 1] + image.data[i + 2]) / 3;
      }
    for (const r of [2, 3, 4, 5, 7, 9, 12, 16, 21, 28]) {
      if (r * 10 > Math.min(w, h)) break;
      const d = Math.round(r * 0.707);
      const offsets = [
        r,
        -r,
        r * w,
        -r * w,
        d * w + d,
        d * w - d,
        -d * w + d,
        -d * w - d,
      ];
      for (let y = r; y < h - r; y++)
        for (let i = y * w + r, end = y * w + w - r; i < end; i++) {
          const c = gray[i];
          if (
            gray[i + r] < c + 6 ||
            gray[i - r] < c + 6 ||
            gray[i + r * w] < c + 6 ||
            gray[i - r * w] < c + 6
          )
            continue;
          let lo = 255,
            sum = 0;
          for (const offset of offsets) {
            const value = gray[i + offset] - c;
            lo = Math.min(lo, value);
            sum += value;
          }
          const value = (lo + sum / 8) / (1 + r * 0.035);
          if (lo > 4 && value > score[i]) {
            score[i] = value;
            radii[i] = r;
          }
        }
    }
    const candidates = [];
    for (let i = 0; i < score.length; i++) {
      if (score[i] < 25) continue;
      const r = radii[i];
      let peak = true;
      for (let j = -r; j <= r && peak; j++)
        for (let k = -r; k <= r; k++) {
          const q = i + j * w + k;
          if (score[q] > score[i] || (score[q] === score[i] && q < i)) {
            peak = false;
            break;
          }
        }
      if (peak)
        candidates.push({ x: i % w, y: Math.floor(i / w), r, score: score[i] });
    }
    return candidates
      .sort((a, b) => b.score - a.score)
      .slice(0, 1600)
      .map((p) => ({
        x: box.x + p.x * step + 0.5,
        y: box.y + p.y * step + 0.5,
        r: p.r * step,
      }));
  }

  // Least squares fit of the eight free coefficients of a planar homography.
  function fitPlane(nodes) {
    const m = Array.from({ length: 8 }, () => new Float64Array(9));
    for (const { u, v, x, y } of nodes) {
      for (const row of [
        [u, v, 1, 0, 0, 0, -u * x, -v * x, x],
        [0, 0, 0, u, v, 1, -u * y, -v * y, y],
      ]) {
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 9; j++) m[i][j] += row[i] * row[j];
      }
    }
    for (let i = 0; i < 8; i++) {
      let pivot = i;
      for (let j = i + 1; j < 8; j++)
        if (Math.abs(m[j][i]) > Math.abs(m[pivot][i])) pivot = j;
      [m[i], m[pivot]] = [m[pivot], m[i]];
      const divisor = m[i][i];
      if (Math.abs(divisor) < 1e-8) return null;
      for (let j = i; j < 9; j++) m[i][j] /= divisor;
      for (let j = 0; j < 8; j++)
        if (j !== i) {
          const scale = m[j][i];
          for (let k = i; k < 9; k++) m[j][k] -= scale * m[i][k];
        }
    }
    const [a, b, c, d, e, f, g, h] = m.map((r) => r[8]);
    return (u, v) => ({
      x: (a * u + b * v + c) / (1 + g * u + h * v),
      y: (d * u + e * v + f) / (1 + g * u + h * v),
    });
  }

  function detectPhoto(image, box) {
    const dots = holes(image, box);
    if (dots.length < 15) return null;
    const votes = new Map();
    for (const p of dots) {
      let nearest = Infinity,
        angle = 0;
      for (const q of dots) {
        const dx = q.x - p.x,
          dy = q.y - p.y,
          d = dx * dx + dy * dy;
        if (d > Math.max(16, 3 * p.r * p.r) && d < nearest) {
          nearest = d;
          angle = Math.atan2(dy, dx);
        }
      }
      const pitch = Math.sqrt(nearest);
      if (pitch > p.r * 6) continue;
      const bin = Math.round(Math.log(pitch) * 7),
        turn = Math.round((angle * 24) / Math.PI);
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          const key = bin + a + ":" + ((turn + b + 60) % 12);
          const v = votes.get(key) || { n: 0, length: 0, x: 0, y: 0 };
          v.n++;
          v.length += pitch;
          v.x += Math.cos(4 * angle);
          v.y += Math.sin(4 * angle);
          votes.set(key, v);
        }
    }
    const [v] = [...votes.values()].sort((a, b) => b.n - a.n);
    if (!v || v.n < 10) return null;
    const pitch = v.length / v.n,
      angle = Math.atan2(v.y, v.x) / 4;
    const dx = pitch * Math.cos(angle),
      dy = pitch * Math.sin(angle);
    const available = new Set(dots);
    let largest = [];
    for (const p of available) {
      const nodes = [{ ...p, u: 0, v: 0 }],
        used = new Set(["0:0"]);
      available.delete(p);
      for (const node of nodes) {
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const u = node.u + a,
            v = node.v + b,
            key = u + ":" + v;
          if (used.has(key)) continue;
          const x = node.x + dx * a - dy * b,
            y = node.y + dy * a + dx * b;
          let match,
            dist = (0.33 * pitch) ** 2;
          for (const q of available) {
            const d = (q.x - x) ** 2 + (q.y - y) ** 2;
            if (d < dist) {
              dist = d;
              match = q;
            }
          }
          if (match) {
            available.delete(match);
            used.add(key);
            nodes.push({ ...match, u, v });
          }
        }
      }
      if (nodes.length > largest.length) largest = nodes;
    }
    if (largest.length < 15) return null;
    // Fused beads often show a second set of dark gaps halfway
    // between adjacent rows. Separate the two interleaved lattices.
    if (Math.abs(angle) > Math.PI * 0.21) {
      const sign = Math.sign(angle);
      const groups = [[], []];
      for (const p of largest) {
        const u = (p.u - sign * p.v) / 2,
          v = (sign * p.u + p.v) / 2;
        groups[Number(!Number.isInteger(u))].push({ ...p, u, v });
      }
      largest = groups.sort((a, b) => b.length - a.length)[0];
    }
    const map = fitPlane(largest);
    if (!map) return null;
    const aligned = largest.filter((p) => {
      const q = map(p.u, p.v);
      return Math.hypot(p.x - q.x, p.y - q.y) < pitch * 0.25;
    });
    if (aligned.length < largest.length * 0.72) return null;
    const us = aligned.map((p) => p.u),
      vs = aligned.map((p) => p.v);
    const l = Math.min(...us) - 0.5,
      r = Math.max(...us) + 0.5,
      t = Math.min(...vs) - 0.5,
      b = Math.max(...vs) + 0.5;
    const quad = [map(l, t), map(r, t), map(r, b), map(l, b)];
    if (
      r - l > 120 ||
      b - t > 120 ||
      Math.min(r - l, b - t) < 3 ||
      aligned.length < (r - l) * (b - t) * 0.16
    )
      return null;
    if (
      !quad.every(
        (p) =>
          p.x >= -3 * pitch &&
          p.x <= image.width + 3 * pitch &&
          p.y >= -3 * pitch &&
          p.y <= image.height + 3 * pitch,
      )
    )
      return null;
    if ((r - l) * (b - t) * pitch * pitch < box.w * box.h * 0.045) return null;
    return { quad, cols: r - l, rows: b - t, photo: true };
  }
  return { project, detect, detectInside, detectPhoto, features, classify };
})();
export default BeadGrid;
