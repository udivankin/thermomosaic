import { useLayoutEffect, useRef } from "react";
import { sprite } from "./patterns";
function fill(c, w, i, value) {
  const target = c[i],
    stack = [i];
  if (value === target) return;
  while (stack.length) {
    const k = stack.pop();
    if (c[k] !== target) continue;
    c[k] = value;
    if (k % w) stack.push(k - 1);
    if (k % w < w - 1) stack.push(k + 1);
    if (k >= w) stack.push(k - w);
    if (k + w < c.length) stack.push(k + w);
  }
}
export function Board({ s, tool: current, update, snapshot, t }) {
  const ref = useRef(),
    drag = useRef(),
    lastZoom = useRef(s.zoom);
  const { w, h, c, zoom } = s;
  useLayoutEffect(() => {
    const cv = ref.current,
      wrap = cv.parentElement.parentElement;
    function draw() {
      const margin = innerWidth <= 720 ? 44 : 78;
      const step =
        Math.max(
          1,
          Math.min(
            48,
            (wrap.clientWidth - margin) / w,
            (wrap.clientHeight - margin) / h,
          ),
        ) * zoom;
      const W = w * step,
        H = h * step,
        dpr = Math.min(devicePixelRatio || 1, 4096 / Math.max(W, H));
      const ratio = zoom / lastZoom.current;
      const x =
          (wrap.scrollLeft + wrap.clientWidth / 2) * ratio -
          wrap.clientWidth / 2,
        y =
          (wrap.scrollTop + wrap.clientHeight / 2) * ratio -
          wrap.clientHeight / 2;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.width = W + "px";
      cv.style.height = H + "px";
      const ctx = cv.getContext("2d");
      ctx.scale(dpr, dpr);
      c.forEach((v, i) =>
        ctx.drawImage(
          sprite(v),
          (i % w) * step,
          Math.floor(i / w) * step,
          step,
          step,
        ),
      );
      if (ratio !== 1) {
        wrap.scrollTo(x, y);
        lastZoom.current = zoom;
      }
    }
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [c, w, h, zoom]);
  function paint(e) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.tool === "pan") {
      d.wrap.scrollTo(d.x - e.clientX, d.y - e.clientY);
      return;
    }
    const r = ref.current.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) * w) / r.width),
      y = Math.floor(((e.clientY - r.top) * h) / r.height);
    if (x < 0 || x >= w || y < 0 || y >= h) {
      d.last = null;
      return;
    }
    const i = y * w + x;
    if (d.tool === "pick") {
      if (c[i] >= 0) update({ col: c[i], tool: "pen" });
      drag.current = null;
      return;
    }
    if (d.tool === "fill") {
      fill(d.cells, w, i, s.col);
      drag.current = null;
    } else {
      const dx = (d.last?.x ?? x) - x,
        dy = (d.last?.y ?? y) - y;
      const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
      for (let k = 0; k < steps; k++)
        d.cells[
          Math.round(y + (k * dy) / steps) * w +
            Math.round(x + (k * dx) / steps)
        ] = d.tool === "erase" ? -1 : s.col;
      d.last = { x, y };
    }
    update({ c: d.cells.slice() });
  }
  function start(e) {
    if (drag.current) return;
    const cv = ref.current,
      wrap = cv.parentElement.parentElement;
    cv.setPointerCapture(e.pointerId);
    const tool = e.button === 1 ? "pan" : e.button === 2 ? "erase" : current;
    drag.current = {
      id: e.pointerId,
      tool,
      wrap,
      x: e.clientX + wrap.scrollLeft,
      y: e.clientY + wrap.scrollTop,
      cells: c.slice(),
    };
    if (!["pick", "pan"].includes(tool)) snapshot();
    paint(e);
  }
  const end = (e) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };
  return (
    <div id="wrap">
      <div className="board">
        <canvas
          ref={ref}
          id="cv"
          aria-label={t("Поле термомозаики", "Bead board")}
          style={{ cursor: current === "pan" ? "grab" : "crosshair" }}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={start}
          onPointerMove={paint}
          onPointerUp={(e) => {
            paint(e);
            end(e);
          }}
          onLostPointerCapture={end}
          onPointerCancel={end}
        />
      </div>
    </div>
  );
}
