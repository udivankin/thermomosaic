import { useState, useEffect, useRef, memo } from "react";
import { Board } from "./Board";
import { Button, Icon } from "./Icon";
const normalize = (s) => s.toLowerCase().replaceAll("ё", "е");
const Library = memo(function Library({ app }) {
  const { s, t, patterns, translate, load, side, setSide, open } = app;
  const [query, search] = useState("");
  const groups = [...new Set(patterns.map((p) => p.g))];
  const gal = useRef();
  useEffect(() => {
    gal.current.scrollTop = 0;
  }, [query, s.gal]);
  const visible = patterns.filter(
    (p) =>
      app.inGroup(p) &&
      normalize(p.n + " " + translate(p.n)).includes(normalize(query.trim())),
  );
  return (
    <aside id="library" className={side === "library" ? "open" : ""}>
      <div className="row">
        <h2>{t("Библиотека", "Library")}</h2>
        <small id="count">{visible.length}</small>
        <Button
          id="new"
          className="push"
          icon="plus"
          title={t("Новая схема", "New pattern")}
          onClick={() => {
            load({
              w: 29,
              h: 29,
              c: Array(841).fill(-1),
              name: "Новая схема",
              preset: true,
            });
            open("settings");
          }}
        />
        <Button
          className="mobile"
          icon="close"
          title={t("Закрыть", "Close")}
          onClick={() => setSide(null)}
        />
      </div>
      <label className="field">
        <Icon name="search" />
        <input
          id="search"
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder={t("Поиск схем", "Search patterns")}
          aria-label={t("Поиск схем", "Search patterns")}
        />
      </label>
      <label className="field filter">
        <Icon name="grid" />
        <select
          id="tabs"
          aria-label={t("Категория схем", "Category")}
          value={s.gal || "Все"}
          onChange={(e) => app.update({ gal: e.target.value })}
        >
          <option value="Все">{t("Все схемы", "All patterns")}</option>
          {groups.map((g) => (
            <option key={g} value={g}>
              {translate(g)}
            </option>
          ))}
        </select>
        <Icon name="down" />
      </label>
      <div id="gal" ref={gal}>
        {visible.map((p) => (
          <button
            key={p.id}
            data-p={p.id}
            aria-current={s.preset && p.n === s.name}
            title={translate(p.n)}
            onClick={() => app.select(p)}
          >
            <i className="thumb">
              <img src={p.thumb} alt="" />
              <Icon name="check" />
            </i>
            <span>{translate(p.n)}</span>
          </button>
        ))}
        {!visible.length && (
          <p>
            {patterns.length
              ? t(
                  "Измените запрос или категорию.",
                  "Try another search or category.",
                )
              : t("Не удалось загрузить схемы.", "Could not load the library.")}
          </p>
        )}
      </div>
    </aside>
  );
});
function Colors({ app, quick = false }) {
  const { s, palette, choose, used } = app;
  const ids = quick
    ? [...new Set([...used, 1, 0, 3, 5, 6, 11, 13, 14])].slice(0, 8)
    : palette.map((_, i) => i);
  if (!ids.includes(s.col)) ids[7] = s.col;
  return (
    <div id={quick ? "quick" : "pal"}>
      {ids.map((i) => (
        <button
          key={i}
          data-i={i}
          aria-pressed={i === s.col}
          title={palette[i][1] + " · " + (i + 1)}
          aria-label={palette[i][1]}
          onClick={() => choose(i)}
        >
          <i className="bead" style={{ "--c": palette[i][2] }} />
        </button>
      ))}
    </div>
  );
}
function Inspector({ app }) {
  const { s, t, palette, side, setSide, counts, used, choose, add } = app;
  return (
    <aside id="inspector" className={side === "inspector" ? "open" : ""}>
      <div className="row">
        <h2>{t("Палитра", "Palette")}</h2>
        <small className="push">PYSSLA</small>
        <Button
          className="mobile"
          icon="close"
          title={t("Закрыть", "Close")}
          onClick={() => setSide(null)}
        />
      </div>
      <Colors app={app} />
      <div className="row current">
        <span style={{ background: palette[s.col][2] }} />
        <span>{palette[s.col][1]}</span>
        <span className="push" id="colorCode">
          № {s.col + 1}
        </span>
      </div>
      <div className="materials">
        <div className="row">
          <h2>{t("В схеме", "In this pattern")}</h2>
          <small>{used.length}</small>
        </div>
        <div id="inventory">
          {used.map((i) => (
            <button key={i} data-i={i} onClick={() => choose(i)}>
              <i className="bead" style={{ "--c": palette[i][2] }} />
              {palette[i][1]}
              <strong className="push">{counts[i]}</strong>
            </button>
          ))}
          {!used.length && (
            <p>
              {t(
                "Выберите цвет и поставьте первую бусину.",
                "Choose a color and place your first bead.",
              )}
            </p>
          )}
        </div>
      </div>
      <div className="summary">
        <div className="row" id="total">
          {t("Всего бусин", "Total beads")}
          <strong className="push">{counts.reduce((a, b) => a + b, 0)}</strong>
        </div>
        <Button
          id="add"
          icon="pagePlus"
          className="outline"
          disabled={!used.length}
          onClick={() => add(false)}
        >
          {t("Добавить на лист", "Add to sheet")}
        </Button>
      </div>
    </aside>
  );
}
export function Editor({ app }) {
  const { s, t, side, setSide, open, update, edit, label, fmt } = app;
  const tools = [
    ["pen", t("Кисть", "Brush") + " (B)"],
    ["erase", t("Ластик", "Eraser") + " (E)"],
    ["fill", t("Заливка", "Fill") + " (F)"],
    ["pick", t("Пипетка", "Eyedropper") + " (I)"],
    ["pan", t("Перемещение", "Pan") + " (H)"],
  ];
  const settings = () => open("settings");
  return (
    <>
      <div id="workspace">
        <Library app={app} />
        <main inert={!!side}>
          <div className="top row">
            <div className="doc">
              <label className="row">
                <input
                  id="title"
                  value={s.name ? label(s) : ""}
                  maxLength={40}
                  aria-label={t("Название схемы", "Pattern name")}
                  placeholder={t("Без названия", "Untitled")}
                  onChange={(e) =>
                    update({ name: e.target.value, preset: false })
                  }
                />
                <i>
                  <Icon name="rename" />
                </i>
              </label>
              <button id="dimensions" onClick={settings}>
                {s.w} × {s.h} {t("бусин", "beads")} ·{" "}
                {fmt((s.w * s.pitch) / 10)} × {fmt((s.h * s.pitch) / 10)}{" "}
                {t("см", "cm")} <Icon name="down" />
              </button>
            </div>
            <div className="row history">
              <Button
                id="undo"
                icon="undo"
                title={t("Отменить", "Undo") + " (Ctrl+Z)"}
                disabled={!app.undo.length}
                onClick={() => app.restore(false)}
              />
              <Button
                id="redo"
                icon="redo"
                title={t("Вернуть", "Redo") + " (Ctrl+Shift+Z)"}
                disabled={!app.redo.length}
                onClick={() => app.restore(true)}
              />
              <b className="sep" />
              <Button
                icon="settings"
                title={t("Настройки схемы", "Pattern settings")}
                onClick={settings}
              />
            </div>
          </div>
          <Board {...app} />
          <Colors app={app} quick />
          <div className="dock row">
            <div
              className="tools row"
              role="group"
              aria-label={t("Инструменты", "Tools")}
            >
              {tools.map(([tool, title]) => (
                <Button
                  key={tool}
                  data-t={tool}
                  icon={tool}
                  title={title}
                  aria-pressed={s.tool === tool}
                  onClick={() => update({ tool })}
                />
              ))}
              <b className="sep" />
              <Button
                id="flip"
                icon="flip"
                title={t("Отразить по горизонтали", "Flip horizontally")}
                onClick={() =>
                  edit({
                    c: s.c.map((_, i) => s.c[i + s.w - 1 - 2 * (i % s.w)]),
                  })
                }
              />
              <Button
                id="clear"
                icon="trash"
                title={t("Очистить поле", "Clear board")}
                onClick={() => edit({ c: s.c.map(() => -1) })}
              />
            </div>
            <div className="tools row zoom">
              <Button
                id="zout"
                icon="minus"
                title={t("Уменьшить", "Zoom out")}
                disabled={s.zoom <= 0.4}
                onClick={() => update({ zoom: Math.max(0.4, s.zoom / 1.25) })}
              />
              <Button
                id="fit"
                title={t("Вписать в окно", "Fit to window")}
                onClick={() => update({ zoom: 1 })}
              >
                {Math.round(s.zoom * 100)}%
              </Button>
              <Button
                id="zin"
                icon="plus"
                title={t("Увеличить", "Zoom in")}
                disabled={s.zoom >= 4}
                onClick={() => update({ zoom: Math.min(4, s.zoom * 1.25) })}
              />
            </div>
          </div>
          <div className="mobile row shortcuts">
            <Button
              icon="grid"
              data-side="library"
              onClick={() => setSide("library")}
            >
              {t("Схемы", "Library")}
            </Button>
            <button data-side="inspector" onClick={() => setSide("inspector")}>
              <i
                id="activeColor"
                style={{ background: app.palette[s.col][2] }}
              />
              {t("Палитра", "Palette")}
            </button>
            <Button icon="settings" onClick={settings}>
              {t("Сетка", "Grid")}
            </Button>
          </div>
        </main>
        <Inspector app={app} />
      </div>
      <div id="shade" onClick={() => setSide(null)} />
    </>
  );
}
