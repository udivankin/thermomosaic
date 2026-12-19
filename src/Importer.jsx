import { useLayoutEffect, useRef } from "react";
import { Button, Icon } from "./Icon";
import { RGB, sprite, nearest } from "./patterns";
import { setupImporter } from "./importController";
export default function Importer({ t, palette, close, commit, size }) {
  const options = useRef({
    $: (id) => document.getElementById(id),
    RGB,
    sprite,
    nearest,
    t,
    commit,
    size,
  });
  useLayoutEffect(() => setupImporter(options.current), []);
  return (
    <>
      <h2 id="modalHeading">{t("Импорт изображения", "Import image")}</h2>
      <input id="file" type="file" accept="image/*" hidden />
      <div id="dropZone">
        <i>
          <Icon name="upload" />
        </i>
        <h3>
          {t("Выберите фото или скриншот", "Choose a photo or screenshot")}
        </h3>
        <p>
          {t(
            "Перетащите файл сюда или вставьте из буфера обмена. Изображение останется на устройстве.",
            "Drop a file here or paste from the clipboard. Your image stays on this device.",
          )}
        </p>
        <button id="browse" className="primary">
          {t("Выбрать файл", "Choose file")}
        </button>
      </div>
      <div id="importStudio" hidden>
        <div className="row importTop">
          <nav aria-label={t("Способ импорта", "Import method")}>
            <button id="traceMode">
              <Icon name="grid" />
              {t("Сетка бусин", "Bead grid")}
            </button>
            <button id="pictureMode">{t("Картинка", "Picture")}</button>
          </nav>
          <button id="replaceImage" className="push">
            <Icon name="upload" />
            {t("Другой файл", "Change file")}
          </button>
        </div>
        <div className="compare">
          <section>
            <div className="row importBar">
              <strong>{t("Оригинал", "Original")}</strong>
              <button
                className="push gridOnly"
                id="selectArea"
                title={t(
                  "Выделить одну схему на изображении",
                  "Select one design in the image",
                )}
              >
                {t("Выделить", "Select area")}
              </button>
              <button
                className="gridOnly"
                id="autoGrid"
                title={t(
                  "Распознать сетку в рамке",
                  "Detect the grid inside the frame",
                )}
              >
                {t("Автосетка", "Auto grid")}
              </button>
              <button
                id="wholeImage"
                aria-label={t("Вернуть весь кадр", "Reset to full image")}
              >
                <Icon name="undo" />
              </button>
            </div>
            <div className="stage">
              <canvas
                id="sourceGrid"
                tabIndex="0"
                aria-label={t(
                  "Область изображения. Перемещайте рамку стрелками.",
                  "Image area. Use arrow keys to move the frame.",
                )}
              ></canvas>
            </div>
            <div className="row gridOnly controls">
              <label>
                <input id="showMesh" type="checkbox" defaultChecked />{" "}
                {t("Сетка", "Grid")}
              </label>
              <button id="focusGrid" className="push">
                {t("Приблизить", "Zoom in")}
              </button>
            </div>
            <p id="gridHint"></p>
          </section>
          <section>
            <div className="row importBar">
              <strong>{t("Результат", "Preview")}</strong>
              <small id="importCount"></small>
              <button
                className="push"
                id="revertPaint"
                aria-label={t("Отменить правку цвета", "Undo color edit")}
              >
                <Icon name="undo" />
              </button>
            </div>
            <div className="stage">
              <canvas
                id="draft"
                aria-label={t("Предпросмотр мозаики", "Pattern preview")}
              ></canvas>
            </div>
            <div
              id="paintColors"
              role="group"
              aria-label={t("Цвет для исправлений", "Correction color")}
            >
              {palette.map((p, i) => (
                <button key={i} data-color={i} title={p[1]} aria-label={p[1]}>
                  <i className="bead" style={{ "--c": p[2] }} />
                </button>
              ))}
              <Button
                data-color="-1"
                icon="erase"
                title={t("Ластик", "Eraser")}
              />
            </div>
            <div className="row controls">
              <label className="gridOnly">
                <input id="propagate" type="checkbox" />{" "}
                {t("Похожие цвета", "Similar colors")}
              </label>
              <label className="gridOnly push">
                <input id="showDoubts" type="checkbox" />{" "}
                <span id="doubtCount">{t("Проверить", "Review")}</span>
              </label>
            </div>
            <p id="paintHint">
              {t(
                "Выберите цвет или ластик и нажмите на бусину для исправления.",
                "Choose a color or eraser and click a bead to correct it.",
              )}
            </p>
          </section>
        </div>
        <div className="row importOptions">
          <label>
            {t("Столбцы", "Columns")}{" "}
            <input type="number" id="gridCols" min="1" max="120" step="1" />
          </label>
          <label>
            {t("Ряды", "Rows")}{" "}
            <input type="number" id="gridRows" min="1" max="120" step="1" />
          </label>
          <label className="gridOnly">
            {t("Убрать фон", "Remove background")}{" "}
            <input
              id="tolerance"
              type="range"
              min="0"
              max="100"
              defaultValue="33"
            />
            <output id="tolValue">33</output>
          </label>
          <label
            className="gridOnly"
            title={t(
              "Оставить только бусины с тёмным центром на фотографии",
              "Keep only beads with dark centers in the photo",
            )}
          >
            <input type="checkbox" id="byHole" />{" "}
            {t("Только с отверстием", "Holes only")}
          </label>
          <label id="pictureBg">
            <input type="checkbox" id="bgw" defaultChecked />{" "}
            {t("Убрать белый фон", "Remove white background")}
          </label>
        </div>
        <div className="row importFooter">
          <span id="importStatus" role="status"></span>
          <button className="push" onClick={close}>
            {t("Отмена", "Cancel")}
          </button>
          <button id="applyImport" className="primary">
            <Icon name="check" />
            {t("В редактор", "Open in editor")}
          </button>
        </div>
      </div>
      <p id="importError" role="alert" hidden></p>
    </>
  );
}
