const key = "businka-project";
// Earlier versions stored under brand-named keys. Move those values once.
const legacy = {
  [key]: "pyssla-mosaic",
  "businka-language": "pyssla-language",
};
export function read(key) {
  try {
    const old = legacy[key];
    if (old && localStorage.getItem(key) === null) {
      const value = localStorage.getItem(old);
      if (value !== null) {
        localStorage.setItem(key, value);
        localStorage.removeItem(old);
      }
    }
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// Keep recent undo steps across sessions without letting a large drawing
// fill the browser's storage quota. The current project always takes priority.
function recent(stack) {
  let cells = 0;
  let start = stack.length;
  while (start && cells + stack[start - 1].c.length <= 80000) {
    cells += stack[--start].c.length;
  }
  return stack.slice(start);
}
export function openProject(defaults, names) {
  let previous = read(key);
  let state = defaults,
    undo = [],
    redo = [];
  let invalid = false;
  if (previous !== null) {
    try {
      const { history, ...saved } = JSON.parse(previous);
      if (!Array.isArray(saved.c) || saved.c.length !== saved.w * saved.h)
        throw new Error();
      const migrate = (o) => ({
        ...o,
        preset: o.preset ?? Object.hasOwn(names, o.name),
      });
      state = {
        ...defaults,
        ...migrate(saved),
        set: (saved.set || []).map(migrate),
      };
      undo = history?.undo || [];
      redo = history?.redo || [];
    } catch {
      // Preserve an unreadable save until the user explicitly starts over.
      invalid = true;
    }
  }
  function save(next) {
    if (invalid) return "invalid";
    if (next === state && previous !== null) return;
    try {
      if (localStorage.getItem(key) !== previous) return "conflict";
      let value = JSON.stringify({
        ...next,
        history: { undo: recent(undo), redo: recent(redo) },
      });
      try {
        localStorage.setItem(key, value);
      } catch {
        value = JSON.stringify(next);
        localStorage.setItem(key, value);
      }
      previous = value;
    } catch {
      return "unavailable";
    }
  }
  return {
    state,
    undo,
    redo,
    save,
    reset() {
      invalid = false;
      undo.length = redo.length = 0;
    },
  };
}
