const paths = {
  printer: "M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1",
  pan: "M7 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1c-3 0-5-3-7-6l-2-3q-1-3 2-2l2 2z",
  pen: "M4 16 16.7 3.3a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L8 20l-5 1z M14.5 5.5l4 4",
  rename:
    "M4 16 16.7 3.3a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L8 20l-5 1z M14.5 5.5l4 4",
  pages:
    "M8 3h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8z M4 7v14h12 M11 8h6 M11 12h4",
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  close: "M6 6l12 12M6 18 18 6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  down: "m6 9 6 6 6-6",
  undo: "M9 5 4 10l5 5M4 10h10q6 0 6 6v3",
  redo: "m15 5 5 5-5 5m5-5H10q-6 0-6 6v3",
  settings:
    "M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
  erase:
    "M3 14 14 3a1.5 1.5 0 0 1 2 0l5 5a1.5 1.5 0 0 1 0 2L11 20H8l-5-5z M8 9l8 6m-6 5h11",
  fill: "M3 12 12 3l8 8-9 9a2 2 0 0 1-3 0l-5-5q-1-1 0-3Zm2-10 7 7m-9 4h15m3 2q-4 5 0 6 3-1 0-6Z",
  pick: "M14 6 17 3a2.8 2.8 0 0 1 4 4l-3 3m-6-5 7 7M13 7 4 16l-1 5 5-1 9-9",
  flip: "M12 3v3m0 4v4m0 4v3M8 5 2 19h6zM16 5l6 14h-6z",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7",
  pagePlus: "M19 11V7l-4-4H5v18h7M14 3v5h5m-5 9h8m-4-4v8",
  check: "m5 12 5 5L20 7",
};
export function Icon({ name }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Button({ icon, title, children, ...props }) {
  return (
    <button title={title} aria-label={title} {...props}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}
