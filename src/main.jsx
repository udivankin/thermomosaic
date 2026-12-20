import { read, openProject } from "./project";
import {
  useLayoutEffect,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import { PAL, loadPresets, parse } from "./patterns";
import names from "./names.json";
import { Editor } from "./Editor";
import { Sheets } from "./Sheets";
import { Dialogs } from "./Dialogs";
import { Button } from "./Icon";
import { layout } from "./layout";
import "./studio.css";

const englishColors = [
  "White",
  "Black",
  "Gray",
  "Red",
  "Pink",
  "Orange",
  "Yellow",
  "Beige",
  "Light brown",
  "Brown",
  "Lime",
  "Green",
  "Light blue",
  "Blue",
  "Purple",
];
const language =
  read("businka-language") ||
  (navigator.language.startsWith("ru") ? "ru" : "en");
function initial(patterns) {
  const p = patterns[0];
  const base = {
    ...(p ? parse(p, 1) : { w: 29, h: 29, c: Array(841).fill(-1) }),
    name: p?.n || "Новая схема",
    preset: true,
    col: 5,
    tool: "pen",
    zoom: 1,
    pitch: 5,
    printerScale: 100,
    nums: false,
    empty: true,
    set: [],
    so: "p",
    nid: 0,
  };
  return openProject(base, names);
}
function App({ patterns }) {
  const [project] = useState(() => initial(patterns));
  const { undo, redo } = project;
  const [lang, setLang] = useState(language),
    [s, setState] = useState(project.state);
  const [saveError, setSaveError] = useState();
  const print = !!s.sheetsView;
  const setPrint = (sheetsView) => update({ sheetsView });
  const [side, setSide] = useState(null),
    [dialog, open] = useState(null),
    [message, show] = useState("");
  const timer = useRef();
  function newProject(w, h) {
    project.reset();
    update({
      w,
      h,
      c: Array(w * h).fill(-1),
      name: "Новая схема",
      preset: true,
      zoom: 1,
      tool: "pen",
      set: [],
      nid: 0,
      so: "p",
      sheetsView: false,
      gal: "Все",
    });
    setSide(null);
    open(null);
  }
  const t = useCallback((ru, en) => (lang === "ru" ? ru : en), [lang]);
  const translate = (n) => t(n, names[n] ?? n);
  const label = (o) =>
    (o.preset ? translate(o.name) : o.name) || t("Схема", "Pattern");
  const fmt = (n) =>
    t(
      String(Math.round(n * 10) / 10).replace(".", ","),
      String(Math.round(n * 10) / 10),
    );
  const palette = PAL.map(([id, n, color], i) => [
    id,
    t(n, englishColors[i]),
    color,
  ]);
  const plan = layout(s, label);
  const counts = Array(15).fill(0);
  for (const i of s.c) if (i >= 0) counts[i]++;
  const used = counts
    .map((_, i) => i)
    .filter((i) => counts[i])
    .sort((a, b) => counts[b] - counts[a]);
  function notify(text) {
    clearTimeout(timer.current);
    show(text);
    timer.current = setTimeout(() => show(""), 3800);
  }
  function update(values) {
    setState((old) => ({ ...old, ...values }));
  }
  function doc() {
    const { w, h, c, zoom, name, preset } = s;
    return { w, h, c, zoom, name, preset };
  }
  function snapshot() {
    undo.push(doc());
    if (undo.length > 150) undo.shift();
    redo.length = 0;
  }
  function edit(values) {
    snapshot();
    update(values);
  }
  function restore(forward) {
    const [from, to] = forward ? [redo, undo] : [undo, redo];
    if (!from.length) return;
    to.push(doc());
    update(from.pop());
  }
  function load({ name, w, h, c, preset = false }) {
    edit({ name, w, h, c, preset, zoom: 1, tool: "pen" });
    setSide(null);
    setPrint(false);
  }
  function select(p) {
    load({ ...parse(p, 1), name: p.n, preset: true });
  }
  function choose(col) {
    update({ col, tool: s.tool === "fill" ? "fill" : "pen" });
    setSide(null);
  }
  function changeSheets(fn) {
    const next = { ...s, set: s.set.map((item) => ({ ...item })) };
    const l = layout(next, label);
    fn(next, l);
    l.compact();
    setState(next);
  }
  const inGroup = (p) => !s.gal || s.gal === "Все" || s.gal === p.g;
  function insert(items) {
    setSide(null);
    changeSheets((next, l) => {
      const old = next.set.length;
      for (const it of items) l.addItem(it.name, it.w, it.h, it.c, it.preset);
      const added = next.set.length - old;
      if (!old) l.bestLayout();
      else if (items.length > 1) l.autoLayout(next.so);
      notify(
        added
          ? t("Добавлено на лист", "Added to sheets") + " · " + added
          : t(
              "Схема не помещается на A4. Скачайте её отдельно.",
              "Pattern too large for A4. Download it separately.",
            ),
      );
    });
  }
  const add = (group) =>
    insert(
      group
        ? patterns
            .filter(inGroup)
            .map((p) => ({ ...p, name: p.n, preset: true }))
        : [s],
    );
  useLayoutEffect(() => {
    setSaveError(project.save(s));
  }, [s, project]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t(
      "Бусинка — редактор термомозаики",
      "Businka · Fuse bead editor",
    );
    try {
      localStorage.setItem("businka-language", lang);
    } catch {
      /* storage unavailable */
    }
  }, [lang, t]);
  useEffect(() => {
    const media = matchMedia("(max-width:940px)");
    const clear = () => setSide(null);
    media.addEventListener("change", clear);
    return () => media.removeEventListener("change", clear);
  }, []);
  // Holding Option (Alt) turns the pointer into a remover: the eraser in the
  // editor, and click-to-remove on A4 sheets. Pointer events resync the state
  // in case the key was released while the window was out of focus.
  const [alt, setAlt] = useState(false);
  useEffect(() => {
    const key = (e) => {
      if (e.key !== "Alt") return;
      setAlt(e.type === "keydown");
      // Keep Windows browsers from moving focus to their menu bar.
      if (!e.target.matches?.("input,textarea,select")) e.preventDefault();
    };
    const pointer = (e) => setAlt(e.altKey);
    const reset = () => setAlt(false);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("pointermove", pointer, true);
    window.addEventListener("pointerdown", pointer, true);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("pointermove", pointer, true);
      window.removeEventListener("pointerdown", pointer, true);
      window.removeEventListener("blur", reset);
    };
  }, []);
  const altName = /Mac|iP/.test(navigator.platform) ? "Option" : "Alt";
  useEffect(() => {
    function keys(e) {
      if (dialog || print) return;
      if (e.key === "Escape") {
        setSide(null);
        return;
      }
      if (e.target.matches("input,select")) return;
      const k = e.code.replace("Key", "").toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ["z", "y"].includes(k)) {
        e.preventDefault();
        restore(k === "y" || e.shiftKey);
        return;
      }
      const tool = { b: "pen", e: "erase", f: "fill", i: "pick", h: "pan" }[k];
      if (tool && !e.ctrlKey && !e.metaKey && !e.altKey) update({ tool });
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  const app = {
    s,
    t,
    alt: alt && !dialog,
    altName,
    tool: alt && !dialog ? "erase" : s.tool,
    patterns,
    label,
    translate,
    fmt,
    palette,
    plan,
    counts,
    used,
    side,
    setSide,
    print,
    dialog,
    open,
    close: () => open(null),
    update,
    edit,
    load,
    select,
    choose,
    newProject,
    snapshot,
    restore,
    undo,
    redo,
    changeSheets,
    inGroup,
    insert,
    add,
    notify,
  };
  return (
    <>
      <header inert={!!side}>
        <div className="brand">
          <img src="./flower.svg" alt="" />
          {t("Бусинка", "Businka")}
        </div>
        <nav aria-label={t("Режим работы", "Workspace")}>
          <Button
            id="editMode"
            icon="pen"
            aria-pressed={!print}
            onClick={() => setPrint(false)}
          >
            {t("Редактор", "Editor")}
          </Button>
          <Button
            id="printMode"
            icon="pages"
            aria-pressed={print}
            onClick={() => setPrint(true)}
          >
            {t("Листы A4", "A4 sheets")}{" "}
            {!!s.set.length && <small>{s.set.length}</small>}
          </Button>
        </nav>
        <div className="row actions">
          <div className="languages" role="group" aria-label="Language / Язык">
            {["en", "ru"].map((code) => (
              <button
                key={code}
                lang={code}
                aria-pressed={lang === code}
                onClick={() => {
                  setLang(code);
                  show("");
                }}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          <Button
            data-open-dialog="importer"
            icon="upload"
            title={t("Импорт изображения", "Import image")}
            onClick={() => open("importer")}
          >
            <span>{t("Импорт", "Import")}</span>
          </Button>
          <Button
            data-open-dialog="printer"
            icon="printer"
            title={t("Печать", "Print")}
            onClick={() => open("printer")}
          >
            <span>{t("Печать", "Print")}</span>
          </Button>
          <Button
            data-open-dialog="exporter"
            className="primary"
            icon="download"
            title={t("Экспорт PDF", "Export PDF")}
            onClick={() => open("exporter")}
          >
            <span>{t("Экспорт PDF", "Export PDF")}</span>
          </Button>
        </div>
      </header>
      {print ? <Sheets app={app} /> : <Editor app={app} />}
      {dialog && <Dialogs app={app} />}
      {saveError && (
        <div className="saveError" role="alert">
          {saveError === "conflict"
            ? t(
                "Проект изменён в другой вкладке. Автосохранение остановлено. Обновите страницу для загрузки последней версии.",
                "Project changed in another tab. Autosave paused. Reload to see the saved version.",
              )
            : saveError === "invalid"
              ? t(
                  "Не удалось открыть проект. Создайте новый, чтобы заменить его.",
                  "Saved project unreadable. Start a new project to replace it.",
                )
              : t(
                  "Не удалось сохранить проект. Проверьте хранилище браузера.",
                  "Project not saved. Check your browser storage.",
                )}
        </div>
      )}
      <div id="msg" role="status">
        {message}
      </div>
    </>
  );
}
const root = createRoot(document.getElementById("root"));
root.render(<p>{language === "ru" ? "Загрузка…" : "Loading…"}</p>);
loadPresets()
  .catch(() => [])
  .then((patterns) => root.render(<App patterns={patterns} />));
