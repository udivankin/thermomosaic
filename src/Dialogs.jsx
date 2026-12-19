import { useLayoutEffect, useRef } from "react";
import { Button } from "./Icon";
import Importer from "./Importer";
import { trimCells, resize } from "./patterns";
import { download } from "./pdf";
export function Dialogs({ app }) {
  const {
    s,
    t,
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
  async function save(group) {
    close();
    notify(t("Готовлю PDF…", "Creating PDF…"));
    try {
      await download(s, group, app);
      notify(
        t(
          "PDF скачан. Печатайте в масштабе 100%.",
          "PDF downloaded. Print at 100% scale.",
        ),
      );
    } catch {
      notify(t("Не удалось создать PDF", "Could not create PDF"));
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
      {dialog === "exporter" && (
        <>
          <h2 id="modalHeading">{t("Экспорт PDF", "Export PDF")}</h2>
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
                  changeSheets((next, l) => {
                    next.pitch = pitch;
                    l.autoLayout(s.so);
                  });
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
            {t(
              "Печатайте на A4 в масштабе 100%. Длина контрольной линейки на бумаге должна быть 10 см.",
              "Print at 100% scale on A4 paper. The printed ruler should measure 10 cm.",
            )}
          </p>
          <p>
            {t("Текущая схема", "Current pattern")} · {single.n} × A4 ·{" "}
            {single.o === "p"
              ? t("Книжная", "Portrait")
              : t("Альбомная", "Landscape")}
          </p>
          <Button
            id="pdf1"
            className={print ? "outline" : "primary"}
            icon="download"
            disabled={!app.used.length}
            onClick={() => save(false)}
          >
            {t("Скачать схему", "Download pattern")}
          </Button>
          <Button
            id="pdf2"
            className={print ? "primary" : "outline"}
            icon="pages"
            disabled={!s.set.length || !!plan.bad.size}
            onClick={() => save(true)}
          >
            {t("Скачать листы", "Download sheets")} ({plan.nPages()})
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
