import BeadGrid from "./bead-grid";
export function setupImporter({ $, RGB, sprite, nearest, t, size, commit }) {
  const dialog = $("importer"),
    studio = $("importStudio");
  const source = $("sourceGrid"),
    draft = $("draft");
  const limit = (v, min, max) => Math.max(min, Math.min(v, max));
  const rect = ({ x, y, w, h }) => [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const edits = new Map(),
    history = [];
  let image, pixels, name, quad, cols, rows, view, draftRect, cells, result;
  let picture = false,
    selecting = false,
    focused = false,
    drag,
    brush = -1,
    revision = 0,
    frame;
  const full = () => ({ x: 0, y: 0, w: image.width, h: image.height });
  const bounds = (points) => {
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const x = Math.min(...xs),
      y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  };
  function clearEdits() {
    edits.clear();
    history.length = 0;
  }
  function dimensions(w, h) {
    $("gridCols").value = cols = w;
    $("gridRows").value = rows = h;
  }
  function chooseRegion(on) {
    selecting = on;
    $("selectArea").setAttribute("aria-pressed", on);
    source.style.cursor = on ? "crosshair" : "move";
    $("gridHint").textContent = on
      ? t(
          "Обведите одну схему целиком. Сетка определится внутри выделения.",
          "Draw a box around a single pattern to detect its grid.",
        )
      : picture
        ? t(
            "Изображение впишется в заданный размер с сохранением пропорций.",
            "The image will fit the selected size without stretching.",
          )
        : t(
            "Потяните углы к внешним краям ячеек. Двигайте рамку мышью или стрелками. Для нескольких схем выберите «Выделить».",
            "Drag corners to the outer edges of the cells. Move the frame by dragging or using arrow keys. Use Select area for multiple designs.",
          );
  }
  function detect(box) {
    let found = BeadGrid.detect(pixels, box);
    if (!found || found.score < 0.14)
      found = BeadGrid.detectPhoto(pixels, box) || found;
    $("byHole").checked = !!found?.photo;
    quad = found?.quad || rect(found || box);
    if (found?.photo) focused = true;
    if (found) {
      dimensions(found.cols, found.rows);
      $("importStatus").textContent = t(
        "Сетка найдена. Проверьте края и цвета.",
        "Grid detected. Check the edges and colors.",
      );
    } else {
      const scale = Math.min(cols / box.w, rows / box.h);
      dimensions(
        Math.max(1, Math.round(box.w * scale)),
        Math.max(1, Math.round(box.h * scale)),
      );
      $("importStatus").textContent = t(
        "Сетка не распознана. Укажите число столбцов и рядов.",
        "No grid detected. Set the column and row counts.",
      );
    }
    clearEdits();
    chooseRegion(false);
    render();
  }
  function toggleMode(simple) {
    picture = simple;
    focused = false;
    drag = null;
    clearEdits();
    studio.classList.toggle("picture", picture);
    $("traceMode").setAttribute("aria-pressed", !picture);
    $("pictureMode").setAttribute("aria-pressed", picture);
    $("wholeImage").hidden = picture;
    source.style.pointerEvents = picture ? "none" : "auto";
    dimensions(...size());
    if (picture) {
      quad = rect(full());
      chooseRegion(false);
      $("importStatus").textContent = t(
        "Картинка будет преобразована в цвета палитры.",
        "The picture will use the palette colors.",
      );
      render();
    } else detect(full());
  }
  function error(message) {
    $("importError").hidden = !message;
    $("importError").textContent = message;
  }
  async function load(file) {
    if (!file) return;
    const token = ++revision,
      url = URL.createObjectURL(file);
    studio.inert = true;
    error("");
    $("applyImport").disabled = true;
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (token !== revision || !dialog.open) return;
      const scale = Math.min(
        1,
        3200 / Math.max(img.naturalWidth, img.naturalHeight),
      );
      const bitmap = document.createElement("canvas");
      bitmap.width = Math.max(1, Math.round(img.naturalWidth * scale));
      bitmap.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = bitmap.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, bitmap.width, bitmap.height);
      pixels = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      image = bitmap;
      name =
        file.name.replace(/\.[^.]+$/, "").slice(0, 40) ||
        t("Мозаика", "Mosaic");
      $("dropZone").hidden = true;
      studio.hidden = false;
      $("tolerance").value = 33;
      $("showMesh").checked = true;
      $("propagate").checked = $("showDoubts").checked = false;
      toggleMode(false);
      dialog.scrollTop = 0;
    } catch {
      if (token === revision) {
        error(
          t(
            "Не удалось прочитать изображение. Выберите другой файл.",
            "Could not read the image. Choose a different file.",
          ),
        );
        $("applyImport").disabled = !result?.colors.some((v) => v >= 0);
      }
    } finally {
      if (token === revision) studio.inert = false;
      URL.revokeObjectURL(url);
    }
  }

  function surface(canvas) {
    const r = canvas.getBoundingClientRect(),
      scale = Math.min(devicePixelRatio || 1, 3);
    canvas.width = Math.round(r.width * scale);
    canvas.height = Math.round(r.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    return { ctx, w: r.width, h: r.height };
  }
  function fit(box, w, h, gap) {
    const scale = Math.min((w - 2 * gap) / box.w, (h - 2 * gap) / box.h);
    return {
      x: w / 2 - (box.x + box.w / 2) * scale,
      y: h / 2 - (box.y + box.h / 2) * scale,
      scale,
    };
  }
  const screen = (p) => ({
    x: view.x + p.x * view.scale,
    y: view.y + p.y * view.scale,
  });
  function drawSource() {
    const { ctx, w, h } = surface(source);
    if (!drag || !view)
      view = fit(focused ? bounds(quad) : full(), w, h, focused ? 26 : 14);
    $("focusGrid").textContent = focused
      ? t("Весь кадр", "Full view")
      : t("Приблизить", "Zoom in");
    ctx.drawImage(
      image,
      view.x,
      view.y,
      image.width * view.scale,
      image.height * view.scale,
    );
    if (picture) return;
    const points = quad.map(screen);
    const map = BeadGrid.project(points);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.moveTo(points[0].x, points[0].y);
    points.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = "#1d163f60";
    ctx.fill("evenodd");
    ctx.beginPath();
    if ($("showMesh").checked && drag?.type !== "region") {
      const line = (a, b) => {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      };
      for (let x = 1; x < cols; x++) line(map(x / cols, 0), map(x / cols, 1));
      for (let y = 1; y < rows; y++) line(map(0, y / rows), map(1, y / rows));
      ctx.strokeStyle = "#27105165";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = "#ffffffa0";
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    ctx.beginPath();
    points.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = "#7346ec";
    ctx.lineWidth = 2;
    ctx.stroke();
    for (const p of points) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#6944d7";
      ctx.fill();
      ctx.strokeStyle = "white";
      ctx.stroke();
    }
  }
  function drawDraft() {
    const { ctx, w, h } = surface(draft);
    draftRect = fit({ x: 0, y: 0, w: cols, h: rows }, w, h, 10);
    const { x, y, scale: s } = draftRect;
    result.colors.forEach((v, i) => {
      const u = x + (i % cols) * s,
        t = y + Math.floor(i / cols) * s;
      ctx.drawImage(sprite(v), u, t, s, s);
      if ($("showDoubts").checked && result.uncertain.has(i)) {
        ctx.strokeStyle = "#ef1680";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(u, t, s, s);
      }
    });
    const count = result.colors.filter((v) => v >= 0).length;
    $("importCount").textContent =
      cols + " × " + rows + " · " + count + t(" шт.", " beads");
    $("applyImport").disabled = !count;
    $("doubtCount").textContent =
      t("Проверить · ", "Review · ") + result.uncertain.size;
    $("revertPaint").disabled = !history.length;
    $("paintHint").textContent = count
      ? t(
          "Выберите цвет или ластик и нажмите на ячейку.",
          "Choose a color or eraser and click a cell.",
        )
      : t(
          "Нет бусин. Уменьшите удаление фона или добавьте цвет.",
          "No beads. Reduce background removal or paint a cell.",
        );
  }

  function resizePicture() {
    const scale = Math.min(cols / image.width, rows / image.height);
    const w = Math.max(1, Math.round(image.width * scale)),
      h = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      image,
      Math.floor((cols - w) / 2),
      Math.floor((rows - h) / 2),
      w,
      h,
    );
    const rgba = ctx.getImageData(0, 0, cols, rows).data;
    const colors = Array.from({ length: cols * rows }, (_, i) => {
      if (edits.has(i)) return edits.get(i);
      const [r, g, b, a] = rgba.subarray(i * 4, i * 4 + 4);
      return a < 128 || ($("bgw").checked && Math.min(r, g, b) > 235)
        ? -1
        : nearest(r, g, b);
    });
    return { colors, uncertain: new Set() };
  }
  function classify() {
    $("tolValue").textContent = $("tolerance").value;
    result = picture
      ? resizePicture()
      : BeadGrid.classify(
          cells,
          cols,
          RGB,
          +$("tolerance").value,
          edits,
          $("propagate").checked,
          $("byHole").checked,
        );
    drawDraft();
  }
  function render() {
    cancelAnimationFrame(frame);
    drawSource();
    if (!picture) cells = BeadGrid.features(pixels, quad, cols, rows);
    classify();
  }
  function pointer(e) {
    const r = source.getBoundingClientRect();
    return {
      x: limit((e.clientX - r.left - view.x) / view.scale, 0, image.width),
      y: limit((e.clientY - r.top - view.y) / view.scale, 0, image.height),
    };
  }
  function translate(points, dx, dy) {
    const b = bounds(points);
    dx = limit(dx, Math.min(0, -b.x), Math.max(0, image.width - b.x - b.w));
    dy = limit(dy, Math.min(0, -b.y), Math.max(0, image.height - b.y - b.h));
    return points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  }
  function convex(points) {
    return points.every((a, i) => {
      const b = points[(i + 1) % 4],
        c = points[(i + 2) % 4];
      return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) > 1;
    });
  }
  source.onpointerdown = (e) => {
    if (picture || drag || e.button !== 0) return;
    const start = pointer(e);
    const corner = quad.findIndex((p) => distance(start, p) * view.scale < 17);
    drag = {
      id: e.pointerId,
      start,
      points: quad,
      corner,
      type: selecting ? "region" : corner >= 0 ? "corner" : "move",
    };
    source.setPointerCapture(e.pointerId);
  };
  source.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = pointer(e),
      { type, start, points, corner } = drag;
    let next;
    if (type === "region") next = rect(bounds([start, p]));
    else if (type === "move")
      next = translate(points, p.x - start.x, p.y - start.y);
    else
      next = points.map((a, i) =>
        i === corner
          ? {
              x: limit(a.x + p.x - start.x, 0, image.width),
              y: limit(a.y + p.y - start.y, 0, image.height),
            }
          : a,
      );
    if (!convex(next)) return;
    quad = next;
    if (type === "region") drawSource();
    else {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(render);
    }
  };
  source.onlostpointercapture = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { type, points } = drag;
    drag = null;
    if (type === "region") {
      const b = bounds(quad);
      if (quad === points || Math.min(b.w, b.h) < 6) {
        quad = points;
        drawSource();
        return;
      }
      focused = true;
      detect({
        x: Math.floor(b.x),
        y: Math.floor(b.y),
        w: Math.floor(b.w),
        h: Math.floor(b.h),
      });
    } else render();
  };
  source.onkeydown = (e) => {
    const step = e.shiftKey ? 5 : 1;
    const d = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[e.key];
    if (d && !picture) {
      e.preventDefault();
      quad = translate(quad, ...d);
      render();
    }
  };

  function selectBrush(index) {
    brush = index;
    for (const el of $("paintColors").children)
      el.setAttribute("aria-pressed", +el.dataset.color === index);
  }
  selectBrush(brush);
  $("paintColors").onclick = (e) => {
    const button = e.target.closest("button");
    if (button) selectBrush(+button.dataset.color);
  };
  draft.onclick = (e) => {
    const r = draft.getBoundingClientRect(),
      { x, y, scale } = draftRect;
    const u = Math.floor((e.clientX - r.left - x) / scale),
      v = Math.floor((e.clientY - r.top - y) / scale);
    if (u < 0 || v < 0 || u >= cols || v >= rows) return;
    const i = v * cols + u;
    history.push([i, edits.get(i)]);
    edits.set(i, brush);
    classify();
  };
  $("revertPaint").onclick = () => {
    const [i, old] = history.pop();
    if (old === undefined) edits.delete(i);
    else edits.set(i, old);
    classify();
  };
  for (const id of ["gridCols", "gridRows"])
    $(id).onchange = () => {
      const value = limit(Math.round(+$(id).value), 1, 120);
      if (history.length)
        $("importStatus").textContent = t(
          "Размер изменён. Цвета рассчитаны заново.",
          "Grid resized. Colors recalculated.",
        );
      dimensions(
        id === "gridCols" ? value : cols,
        id === "gridRows" ? value : rows,
      );
      clearEdits();
      render();
    };
  $("byHole").onchange =
    $("propagate").onchange =
    $("bgw").onchange =
    $("tolerance").oninput =
      classify;
  $("showDoubts").onchange = drawDraft;
  $("showMesh").onchange = drawSource;
  $("focusGrid").onclick = () => {
    focused = !focused;
    drawSource();
  };
  $("traceMode").onclick = () => {
    if (picture) toggleMode(false);
  };
  $("pictureMode").onclick = () => {
    if (!picture) toggleMode(true);
  };
  $("selectArea").onclick = () => {
    if (!selecting) {
      focused = false;
      drawSource();
    }
    chooseRegion(!selecting);
  };
  $("autoGrid").onclick = () => {
    let match = BeadGrid.detectInside(pixels, quad);
    if (!match) {
      const b = bounds(quad);
      const x = Math.max(0, Math.floor(b.x)),
        y = Math.max(0, Math.floor(b.y));
      match = BeadGrid.detectPhoto(pixels, {
        x,
        y,
        w: Math.min(image.width - x, Math.floor(b.w)),
        h: Math.min(image.height - y, Math.floor(b.h)),
      });
    }
    chooseRegion(false);
    if (!match) {
      $("importStatus").textContent = t(
        "Не удалось уточнить сетку. Рамка сохранена.",
        "Could not refine the grid. The frame is unchanged.",
      );
      return;
    }
    if (match.photo) $("byHole").checked = true;
    quad = match.quad;
    dimensions(match.cols, match.rows);
    clearEdits();
    render();
    $("importStatus").textContent = t(
      "Сетка уточнена внутри рамки.",
      "Grid refined inside the frame.",
    );
  };
  $("wholeImage").onclick = () => {
    focused = false;
    detect(full());
  };
  $("applyImport").onclick = () => {
    dialog.close();
    commit({ w: cols, h: rows, c: result.colors, name });
  };
  $("browse").onclick = $("replaceImage").onclick = () => $("file").click();
  $("file").onchange = (e) => {
    load(e.target.files[0]);
    e.target.value = "";
  };
  dialog.ondragover = (e) => {
    e.preventDefault();
    dialog.classList.add("dragover");
  };
  dialog.ondragleave = () => dialog.classList.remove("dragover");
  dialog.ondrop = (e) => {
    e.preventDefault();
    dialog.classList.remove("dragover");
    load(e.dataTransfer.files[0]);
  };
  const paste = (e) => {
    if (dialog.open && e.clipboardData.files.length) {
      e.preventDefault();
      load(e.clipboardData.files[0]);
    }
  };
  document.addEventListener("paste", paste);
  const observer = new ResizeObserver(() => {
    if (image && result && source.clientWidth) {
      drawSource();
      drawDraft();
    }
  });
  observer.observe(source);
  return () => {
    document.removeEventListener("paste", paste);
    observer.disconnect();
    revision++;
    cancelAnimationFrame(frame);
  };
}
