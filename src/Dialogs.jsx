import { useLayoutEffect, useRef } from "react";
import { Button } from "./Icon";
import Importer from "./Importer";
import { trimCells, resize } from "./patterns";
import { layout } from "./layout";
import { compactPage, download } from "./pdf";
export function Dialogs({ app }) {
  const {
    s,
    t,
    fmt,
    dialog,
    edit,
    plan,
    close,
    changeSheets,
    update,
    notify,
    print,
  } = app;
  const ref = useRef();
  useLayoutEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  const single = plan.layoutSingle();
  const direct = dialog === "printer";
  function calibrate(values) {
    changeSheets((next) => {
      Object.assign(next, values);
      const adjusted = layout(next, app.label);
      if (adjusted.bad.size) adjusted.autoLayout(next.so);
    });
  }
  async function save(group) {
    close();
    notify(
      direct
        ? t("Подготовка к печати…", "Preparing to print…")
        : t("Готовлю PDF…", "Creating PDF…"),
    );
    try {
      await download(s, group, app, direct);
      notify(
        direct
          ? ""
          : t(
              `PDF скачан. Масштаб печати ${fmt(s.printerScale)}%.`,
              `PDF downloaded. Print at ${fmt(s.printerScale)}%.`,
            ),
      );
    } catch {
      notify(
        direct
          ? t(
              "Не удалось открыть печать. Скачайте PDF.",
              "Unable to open print dialog. Download the PDF instead.",
            )
          : t("Не удалось создать PDF", "Could not create PDF"),
      );
    }
  }
  return (
    <dialog
      id={dialog}
      ref={ref}
      aria-labelledby="modalHeading"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = e.target.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      {dialog === "importer" && (
        <Importer
          t={t}
          palette={app.palette}
          close={close}
          size={() => [s.w, s.h]}
          commit={(pattern) => {
            app.load(pattern);
            close();
          }}
        />
      )}
      {dialog === "clearSheets" && (
        <>
          <h2 id="modalHeading">{t("Очистить листы?", "Clear all sheets?")}</h2>
          <p>
            {t(
              "Рисунок в редакторе и библиотека сохранятся.",
              "The editor and library will stay unchanged.",
            )}
          </p>
          <button
            id="confirmClear"
            className="primary"
            onClick={() => {
              update({ set: [] });
              close();
            }}
          >
            {t("Очистить листы", "Clear sheets")}
          </button>
          <button onClick={close}>{t("Отмена", "Cancel")}</button>
        </>
      )}
      {dialog === "newProject" && (
        <>
          <h2 id="modalHeading">{t("Новый проект", "New project")}</h2>
          <p>
            {t(
              "Текущая схема, листы A4 и история изменений будут заменены.",
              "This replaces your current pattern, A4 sheets and undo history.",
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              app.newProject(Number(fields.get("w")), Number(fields.get("h")));
            }}
          >
            <div className="row">
              {["w", "h"].map((key) => (
                <label key={key}>
                  {key === "w" ? t("Ширина", "Width") : t("Высота", "Height")}
                  <input
                    type="number"
                    name={key}
                    required
                    min="1"
                    max="120"
                    defaultValue="29"
                  />
                </label>
              ))}
            </div>
            <div className="row">
              <button type="button" onClick={close}>
                {t("Отмена", "Cancel")}
              </button>
              <button type="submit" className="primary">
                {t("Создать", "Create project")}
              </button>
            </div>
          </form>
        </>
      )}
      {dialog === "settings" && (
        <>
          <h2 id="modalHeading">{t("Настройки схемы", "Pattern settings")}</h2>
          <div className="row">
            {["w", "h"].map((key) => (
              <label key={key}>
                {key === "w" ? t("Ширина", "Width") : t("Высота", "Height")}
                <input
                  key={s[key]}
                  type="number"
                  id={key}
                  min="1"
                  max="120"
                  defaultValue={s[key]}
                  onBlur={(e) => {
                    if (!e.target.validity.valid || !e.target.value) {
                      e.target.value = s[key];
                      return;
                    }
                    const { w, h } = { ...s, [key]: +e.target.value };
                    if (w !== s.w || h !== s.h) edit(resize(s, w, h));
                  }}
                />
              </label>
            ))}
          </div>
          <p>
            {t(
              "Размер в бусинах, от 1 до 120. При уменьшении края рисунка обрежутся.",
              "Choose 1–120 beads per side. Reducing the grid crops the edges.",
            )}
          </p>
          <div className="row">
            <button
              id="trim"
              className="outline"
              disabled={!app.used.length}
              onClick={() => edit(trimCells(s.w, s.h, s.c))}
            >
              {t("Обрезать пустое", "Trim edges")}
            </button>
            <button
              id="pad"
              className="outline"
              onClick={() => edit(resize(s, s.w + 2, s.h + 2))}
            >
              {t("+1 по краям", "Add border")}
            </button>
          </div>
          <button className="primary" onClick={close}>
            {t("Готово", "Done")}
          </button>
        </>
      )}
      {(dialog === "exporter" || direct) && (
        <>
          <h2 id="modalHeading">
            {direct ? t("Печать", "Print") : t("Экспорт PDF", "Export PDF")}
          </h2>
          <label className="row">
            {t("Шаг бусины, мм", "Bead spacing, mm")}
            <input
              type="number"
              className="push"
              id="pitch"
              defaultValue={s.pitch}
              min="4"
              max="6"
              step=".05"
              onBlur={(e) => {
                const pitch = +e.target.value;
                if (pitch >= 4 && pitch <= 6 && pitch !== s.pitch)
                  calibrate({ pitch });
                else e.target.value = s.pitch;
              }}
            />
          </label>
          <label>
            <input
              type="checkbox"
              id="nums"
              checked={s.nums}
              onChange={(e) => update({ nums: e.target.checked })}
            />
            {t("Номера цветов на бусинах", "Show color numbers")}
          </label>
          <label>
            <input
              type="checkbox"
              id="empty"
              checked={s.empty}
              onChange={(e) => update({ empty: e.target.checked })}
            />
            {t("Показывать пустые места", "Show empty cells")}
          </label>
          <p>
            {!direct && compactPage(s)
              ? t(
                  "PDF без лишних полей · 201,6 × 285,12 мм. Печатайте на A4 в натуральную величину. Контрольная линейка должна быть 100 мм.",
                  "Trimmed PDF · 201.6 × 285.12 mm. Print at actual size on A4. The ruler should measure 100 mm.",
                )
              : t(
                  `Печать на A4 · ${fmt(s.printerScale)}%. Контрольная линейка должна быть 100 мм.`,
                  `Print on A4 at ${fmt(s.printerScale)}%. The ruler should measure 100 mm.`,
                )}
          </p>
          <details className="calibration">
            <summary>
              {t("Дополнительные настройки печати", "Advanced print settings")}
            </summary>
            {!direct && s.printerScale === 100 && (
              <label>
                <input
                  id="fullPage"
                  type="checkbox"
                  checked={!!s.fullPage}
                  onChange={(e) => update({ fullPage: e.target.checked })}
                />
                {t("Сохранить полные поля A4", "Keep full A4 margins")}
              </label>
            )}
            <label htmlFor="printerScale">
              {t("Масштаб принтера, %", "Printer scale, %")}
            </label>
            <div className="row">
              {[100, 96].map((scale) => (
                <button
                  key={scale}
                  aria-pressed={scale === s.printerScale}
                  onClick={() => calibrate({ printerScale: scale })}
                >
                  {scale}%
                </button>
              ))}
              <input
                key={s.printerScale}
                id="printerScale"
                type="number"
                min="75"
                max="125"
                step="0.1"
                defaultValue={s.printerScale}
                onBlur={(e) => {
                  if (e.target.value && e.target.validity.valid)
                    calibrate({ printerScale: +e.target.value });
                  else e.target.value = s.printerScale;
                }}
              />
            </div>
            <p>
              {t(
                "Если принтер всё равно уменьшает рисунок, укажите его масштаб. Коррекция использует полный лист A4.",
                "If your printer still shrinks the pattern, enter its scale. Compensation uses a full A4 page.",
              )}
            </p>
          </details>
          {!!plan.bad.size && (
            <p role="alert">
              {t(
                "Проверьте расположение схем на листах A4.",
                "Check the layout on your A4 sheets.",
              )}
            </p>
          )}
          <p>
            {t("Текущая схема", "Current pattern")} · {single.n} × A4 ·{" "}
            {single.o === "p"
              ? t("Книжная", "Portrait")
              : t("Альбомная", "Landscape")}
          </p>
          <Button
            id={direct ? "printPattern" : "pdf1"}
            className={print ? "outline" : "primary"}
            icon={direct ? "printer" : "download"}
            disabled={!app.used.length}
            onClick={() => save(false)}
          >
            {direct
              ? t("Печать схемы", "Print pattern")
              : t("Скачать схему", "Download pattern")}
          </Button>
          <Button
            id={direct ? "printSheets" : "pdf2"}
            className={print ? "primary" : "outline"}
            icon={direct ? "printer" : "pages"}
            disabled={!s.set.length || !!plan.bad.size}
            onClick={() => save(true)}
          >
            {direct
              ? t("Печать листов", "Print sheets")
              : t("Скачать листы", "Download sheets")}{" "}
            ({plan.nPages()})
          </Button>
        </>
      )}
      <Button
        className="dismiss"
        icon="close"
        title={t("Закрыть", "Close")}
        onClick={close}
      />
    </dialog>
  );
}
