#!/usr/bin/env node
// Пересобирает patterns/patterns.json по файлам в папке patterns/.
//
//   node tools/build-patterns.mjs
//
// - Каждая подпапка patterns/ — группа, каждый .png в ней — схема (1 пиксель = 1 бусина,
//   прозрачный пиксель = пустое место, цвет подбирается к ближайшему цвету палитры).
// - Схемы, которые уже есть в patterns.json, сохраняют своё название, группу и порядок.
// - Новый файл добавляется в конец своей группы. Название берётся из имени файла,
//   группа — у других схем той же папки, а для новой папки — имя папки.
//   Потом название и группу можно поправить прямо в patterns.json.
// - Записи, чьих файлов больше нет, удаляются.
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  statSync,
  existsSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "patterns");
const manifestPath = join(root, "patterns.json");
const old = existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, "utf8"))
  : [];

const files = [];
for (const dir of readdirSync(root).sort()) {
  if (!statSync(join(root, dir)).isDirectory()) continue;
  for (const f of readdirSync(join(root, dir)).sort())
    if (/\.png$/i.test(f)) files.push(`${dir}/${f}`);
}
const have = new Set(files);
const kept = old.filter((e) => have.has(e.file));
const known = new Set(kept.map((e) => e.file));
const groupOfDir = {};
for (const e of kept) groupOfDir[e.file.split("/")[0]] ??= e.group;

const out = [...kept];
const added = [];
for (const file of files) {
  if (known.has(file)) continue;
  const dir = file.split("/")[0];
  const entry = {
    group: groupOfDir[dir] ?? dir,
    name: file
      .split("/")[1]
      .replace(/\.png$/i, "")
      .replace(/[-_]+/g, " "),
    file,
  };
  // вставляем после последней схемы той же группы
  let at = -1;
  out.forEach((e, i) => {
    if (e.group === entry.group) at = i;
  });
  out.splice(at < 0 ? out.length : at + 1, 0, entry);
  added.push(file);
}
const removed = old.filter((e) => !have.has(e.file)).map((e) => e.file);

writeFileSync(manifestPath, JSON.stringify(out, null, 1) + "\n");
console.log(`patterns.json: ${out.length} схем`);
if (added.length) console.log("добавлены:\n  " + added.join("\n  "));
if (removed.length)
  console.log("убраны (файла нет):\n  " + removed.join("\n  "));
