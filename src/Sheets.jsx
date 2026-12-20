import { useRef, useMemo } from "react";
import { Icon, Button } from "./Icon";
import { thumbCells } from "./patterns";
import { CUT } from "./layout";
function Thumbnail({ item, style }) {
  const src = useMemo(
    () => thumbCells(item.w, item.h, item.c),
    [item.c, item.w, item.h],
  );
  return <img alt="" src={src} style={style} />;
}
const clamp = (x, max) => Math.max(0, Math.min(x, max));
export function Sheets({ app }) {
  const { s, t, label, translate, fmt, add, changeSheets, load, open, plan } =
    app;
  const { nPages, area, M, HH, LAB, size, labParts, bad } = plan;
  const n = nPages(),
    A = area(s.so),
    k = s.set.length,
    drag = useRef();
  function box(x, y, w, h) {
    return {
      left: (x / A.W) * 100 + "%",
      top: (y / A.H) * 100 + "%",
      width: (w / A.W) * 100 + "%",
      height: (h / A.H) * 100 + "%",
    };
  }
  function remove(id) {
    changeSheets((next) => {
      next.set = next.set.filter((i) => i.id !== id);
    });
  }
  function move(item, pg, x, y) {
    const { iw, ih } = size(item);
    changeSheets((next) =>
      Object.assign(
        next.set.find((i) => i.id === item.id),
        { pg, x: clamp(x, A.aw - iw), y: clamp(y, A.ah - ih) },
      ),
    );
  }
  function keys(e, item) {
    const d = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[e.key];
    if (!d) {
      if (["Delete", "Backspace"].includes(e.key)) remove(item.id);
      return;
    }
    e.preventDefault();
    const step = e.shiftKey ? 5 : 1;
    move(item, item.pg, item.x + d[0] * step, item.y + d[1] * step);
  }
  function begin(e, item) {
    if (e.button !== 0) return;
    e.preventDefault();
    if (e.altKey) {
      remove(item.id);
      return;
    }
    const el = e.currentTarget,
      r = el.getBoundingClientRect();
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    drag.current = {
      item,
      dx: e.clientX - r.left,
      dy: e.clientY - r.top,
      left: r.left,
      top: r.top,
    };
  }
  function slide(e) {
    const d = drag.current;
    if (!d) return;
    const el = e.currentTarget;
    el.style.transform =
      "translate(" +
      (e.clientX - d.dx - d.left) +
      "px," +
      (e.clientY - d.dy - d.top) +
      "px)";
    el.classList.add("drag");
  }
  function finish(e) {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const el = e.currentTarget;
    el.classList.remove("drag");
    el.style.transform = "";
    if (e.type === "pointercancel") return;
    const page =
      document
        .elementsFromPoint(e.clientX, e.clientY)
        .find((p) => p.classList.contains("paper")) || el.parentElement;
    const r = page.getBoundingClientRect();
    move(
      d.item,
      +page.dataset.pg,
      Math.round((((e.clientX - d.dx - r.left) * A.W) / r.width) * 2) / 2 -
        A.ax,
      Math.round((((e.clientY - d.dy - r.top) * A.H) / r.height) * 2) / 2 -
        A.ay,
    );
  }
  return (
    <section id="printing">
      <div className="printPanel">
        <h1>{t("Листы A4", "A4 sheets")}</h1>
        <p id="setinfo">
          {t("Схемы", "Patterns")} · {k}　{t("Листы", "Sheets")} · {n}{" "}
          {!!bad.size && (
            <strong>
              {t(
                "Схемы перекрываются или выходят за край.",
                "Patterns overlap or extend past the edge.",
              )}
            </strong>
          )}
        </p>
        <div className="row">
          {["p", "l"].map((o) => (
            <button
              key={o}
              id={"o-" + o}
              aria-pressed={s.so === o}
              onClick={() => changeSheets((_, l) => l.autoLayout(o))}
            >
              {o === "p"
                ? t("Книжная", "Portrait")
                : t("Альбомная", "Landscape")}
            </button>
          ))}
        </div>
        <Button
          id="relayout"
          icon="grid"
          className="outline"
          disabled={!k}
          onClick={() => changeSheets((_, l) => l.autoLayout(s.so))}
        >
          {t("Разложить заново", "Arrange automatically")}
        </Button>
        <Button
          id="addCurrent"
          icon="plus"
          disabled={!app.used.length}
          onClick={() => add(false)}
        >
          {t("Добавить текущую схему", "Add current pattern")}
        </Button>
        <button
          id="addall"
          disabled={!app.patterns.length}
          onClick={() => add(true)}
        >
          {!s.gal || s.gal === "Все"
            ? t("Добавить все схемы", "Add all patterns")
            : t("Добавить группу", "Add category") + " · " + translate(s.gal)}
        </button>
        <div id="chips">
          {s.set.map((item) => (
            <div key={item.id} className="chip">
              <button data-open={item.id} onClick={() => load(item)}>
                {label(item)}
              </button>
              <span>
                {item.w}×{item.h} · {t("лист", "sheet")} {item.pg + 1}
              </span>
              <button data-copy={item.id} onClick={() => app.insert([item])}>
                {t("Копия", "Copy")}
              </button>
              <button
                data-del={item.id}
                aria-label={t("Убрать", "Remove") + " " + label(item)}
                onClick={() => remove(item.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <Button
          icon="trash"
          id="setclear"
          disabled={!k}
          onClick={() => open("clearSheets")}
        >
          {t("Очистить листы", "Clear sheets")}
        </Button>
      </div>
      <div className="pages">
        <p>
          {t(
            "Перетаскивайте схемы между листами. Стрелки сдвигают схему на 1 мм, с Shift — на 5 мм.",
            "Drag patterns between sheets. Arrow keys move a pattern 1 mm, or 5 mm with Shift.",
          )}{" "}
          {t(
            `Чтобы убрать схему, щёлкните по ней с ${app.altName}.`,
            `${app.altName}-click a pattern to remove it.`,
          )}
        </p>
        <div id="sheets" className={app.alt ? "sheets alt" : "sheets"}>
          {!k ? (
            <p>
              {t(
                "Добавьте схему из редактора или группу из библиотеки.",
                "Add the current pattern or a library category.",
              )}
            </p>
          ) : (
            Array.from({ length: n + 1 }, (_, pg) => {
              const items = s.set.filter((i) => i.pg === pg);
              const counts = Array(15).fill(0);
              for (const it of items)
                for (const v of it.c) if (v >= 0) counts[v]++;
              return (
                <div key={pg} className={"pg " + s.so}>
                  <div
                    className={pg === n ? "paper new" : "paper"}
                    data-pg={pg}
                    style={{ "--mm": `calc(100cqw / ${A.W})` }}
                  >
                    {pg === n ? (
                      <Icon name="pagePlus" />
                    ) : (
                      <>
                        <div className="hd" style={box(M, M, A.aw, HH)}>
                          <strong>{t("Схемы мозаик", "Bead patterns")}</strong>{" "}
                          · {items.length} · {fmt(s.pitch)} {t("мм", "mm")}
                          <div className="legend">
                            {counts.map(
                              (num, i) =>
                                num > 0 && (
                                  <span key={i}>
                                    <i
                                      style={{ background: app.palette[i][2] }}
                                    />
                                    × {num}
                                  </span>
                                ),
                            )}
                          </div>
                        </div>
                        <div
                          className="ar"
                          style={box(A.ax, A.ay, A.aw, A.ah)}
                        />
                        <div
                          className="ru"
                          style={box(M, A.H - M - 2, 100 * plan.correction, 1)}
                        />
                        {items.map((item) => {
                          const { iw, ih } = size(item),
                            [name, dims] = labParts(item),
                            pct = (v, of) => (v / of) * 100 + "%";
                          return (
                            <div
                              className={bad.has(item.id) ? "it bad" : "it"}
                              data-id={item.id}
                              key={item.id}
                              tabIndex={0}
                              aria-label={label(item)}
                              style={box(A.ax + item.x, A.ay + item.y, iw, ih)}
                              onPointerDown={(e) => begin(e, item)}
                              onPointerMove={slide}
                              onPointerUp={finish}
                              onPointerCancel={finish}
                              onKeyDown={(e) => keys(e, item)}
                            >
                              <i
                                className="cut"
                                style={{
                                  top: pct(LAB / 2, ih),
                                  borderRadius: `calc(${CUT.R} * var(--mm))`,
                                }}
                              />
                              <span
                                style={{
                                  left: pct(CUT.NX - CUT.NP, iw),
                                  height: pct(LAB, ih),
                                  padding: `0 calc(${CUT.NP} * var(--mm))`,
                                  fontSize: `calc(${CUT.LF} * var(--mm))`,
                                }}
                              >
                                <b>{name}</b>
                                {dims.replace(" ", "\u00a0")}
                              </span>
                              <Thumbnail
                                item={item}
                                style={{
                                  left: pct(CUT.PAD, iw),
                                  top: pct(LAB, ih),
                                  width: pct(item.w * plan.pitch, iw),
                                }}
                              />
                            </div>
                          );
                        })}
                      </>
                    )}
                  </div>
                  {pg === n
                    ? t("Перетащите на новый лист", "Drop here for a new sheet")
                    : t("Лист", "Sheet") + " " + (pg + 1) + " / " + n}
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
