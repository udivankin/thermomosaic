import { inflateSync } from "node:zlib";
import {
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  test,
  expect,
} from "bun:test";
import { chromium } from "playwright";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "../tools/build";
import { serve } from "../tools/serve";
let browser, server, folder, page, errors;
const base = "/thermomosaic/";
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "businka-"));
  await build(folder);
  server = serve(folder, 0, base);
  browser = await chromium.launch();
}, 30000);
afterAll(async () => {
  await browser?.close();
  server?.stop(true);
  if (folder) await rm(folder, { recursive: true, force: true });
});
beforeEach(async () => {
  errors = [];
  page = await (await browser.newContext({ locale: "en-US" })).newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (!response.ok()) errors.push(response.url());
  });
  await page.goto(new URL(base, server.url).href);
  await page.waitForSelector("#gal button");
});
afterEach(async () => {
  await page?.context().close();
  expect(errors).toEqual([]);
});
const click = (selector) => page.locator(selector).first().click();
const state = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("businka-project")));
test("English and Russian library, custom titles and language persist on mobile", async () => {
  expect(await page.locator("#gal button").count()).toBe(112);
  const title = await page.inputValue("#title");
  await click("button[lang=ru]");
  expect(await page.inputValue("#title")).not.toBe(title);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("[data-side=library]");
  await page.fill("#search", "закат");
  expect(await page.locator("#gal button").count()).toBe(1);
  await click("#gal button");
  expect(await page.inputValue("#title")).toBe("Закат у озера");
  await page.fill("#title", "My mosaic");
  await click("button[lang=en]");
  await click("button[lang=ru]");
  await page.reload();
  await page.waitForSelector("#cv");
  expect(await page.locator("html").getAttribute("lang")).toBe("ru");
  expect(await page.inputValue("#title")).toBe("My mosaic");
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
}, 20000);
test("draw a stroke, undo, redo and fill", async () => {
  await click("#new");
  await click("#newProject .primary");
  await click('#pal [data-i="3"]');
  const r = await page.locator("#cv").boundingBox();
  await page.mouse.move(r.x + 5, r.y + 5);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width - 5, r.y + 5);
  await page.mouse.up();
  expect((await state()).c.filter((i) => i === 3).length).toBe(29);
  await click("#undo");
  expect((await state()).c.every((i) => i === -1)).toBe(true);
  await click("#redo");
  await click("[data-t=fill]");
  await page.mouse.click(r.x + 10, r.y + 100);
  expect((await state()).c.every((i) => i === 3)).toBe(true);
}, 15000);
test("holding Option erases beads with a temporary eraser", async () => {
  await click("#new");
  await click("#newProject .primary");
  await click('#pal [data-i="3"]');
  const r = await page.locator("#cv").boundingBox();
  const row = async (y) => {
    await page.mouse.move(r.x + 5, r.y + y);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width - 5, r.y + y);
    await page.mouse.up();
  };
  await row(5);
  expect((await state()).c.filter((i) => i === 3).length).toBe(29);
  const pressed = (tool) =>
    page.getAttribute(`[data-t=${tool}]`, "aria-pressed");
  await page.keyboard.down("Alt");
  expect(await pressed("erase")).toBe("true");
  expect(await pressed("pen")).toBe("false");
  await row(5);
  await page.keyboard.up("Alt");
  expect((await state()).c.every((i) => i === -1)).toBe(true);
  expect(await pressed("pen")).toBe("true");
  expect((await state()).tool).toBe("pen");
  await click("#undo");
  expect((await state()).c.filter((i) => i === 3).length).toBe(29);
}, 15000);
test("Option-click removes a pattern from A4 sheets", async () => {
  await click("#add");
  await click("#printMode");
  await click("[data-copy]");
  expect((await state()).set.length).toBe(2);
  const item = page.locator(".it").first();
  await item.hover();
  await page.keyboard.down("Alt");
  await page.waitForSelector(".sheets.alt");
  await item.click({ modifiers: ["Alt"] });
  await page.keyboard.up("Alt");
  expect((await state()).set.length).toBe(1);
  expect(await page.locator(".sheets.alt").count()).toBe(0);
  await page.locator(".it").first().click();
  expect((await state()).set.length).toBe(1);
}, 15000);
test("preview an adjustable grid, cancel, then import and undo", async () => {
  const original = await state();
  for (const cancel of [true, false]) {
    await click("[data-open-dialog=importer]");
    await page.setInputFiles("#file", "patterns/nature/tiger.png");
    await page.waitForSelector("#draft");
    await page.fill("#gridCols", "21");
    await page.press("#gridCols", "Tab");
    if (cancel) {
      await page.keyboard.press("Escape");
      expect((await state()).c).toEqual(original.c);
      continue;
    }
    await click("#applyImport");
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("businka-project")).name === "tiger",
    );
    expect((await state()).w).toBe(21);
    await click("#undo");
    expect((await state()).c).toEqual(original.c);
  }
}, 20000);
test("arrange A4 sheets and download both PDF formats", async () => {
  await click("#add");
  await click("#printMode");
  await click("[data-copy]");
  expect((await state()).set.length).toBe(2);
  await click("[data-del]");
  expect((await state()).set.length).toBe(1);
  for (const id of ["pdf1", "pdf2"]) {
    await click("[data-open-dialog=exporter]");
    const [file] = await Promise.all([
      page.waitForEvent("download", { timeout: 20000 }),
      click("#" + id),
    ]);
    const raw = Buffer.from(await Bun.file(await file.path()).bytes()).toString(
      "latin1",
    );
    expect(raw.startsWith("%PDF-")).toBe(true);
    checkPage(raw, 0.96);
    const ops = pdfOperators(raw);
    expect(ops.startsWith("1 0 0 1 -")).toBe(true);
    checkDimensions(ops, 1);
  }
}, 50000);
test("a reopened project keeps edits, sheets and undo until New project is confirmed", async () => {
  await page.fill("#title", "Winter");
  await click("#add");
  const before = await state();
  await click("#clear");
  await click("#printMode");
  const storageState = await page.context().storageState();
  await page.context().close();
  page = await browser.newPage({ storageState });
  await page.goto(new URL(base, server.url).href);
  await page.waitForSelector("#printing");
  expect((await state()).set).toEqual(before.set);
  await click("#editMode");
  expect((await state()).c.every((i) => i === -1)).toBe(true);
  await click("#undo");
  expect((await state()).c).toEqual(before.c);
  await click("#new");
  await page.keyboard.press("Escape");
  expect(await page.inputValue("#title")).toBe("Winter");
  await click("#new");
  await page.fill('#newProject [name="w"]', "17");
  await click("#newProject .primary");
  await page.reload();
  await page.waitForSelector("#cv");
  expect((await state()).w).toBe(17);
  expect((await state()).set.length).toBe(0);
  expect(await page.isDisabled("#undo")).toBe(true);
}, 20000);

test("a stale tab cannot overwrite newer edits", async () => {
  const other = await page.context().newPage();
  try {
    await other.goto(page.url());
    await other.waitForSelector("#cv");
    await page.fill("#title", "Saved elsewhere");
    await other.fill("#title", "Old tab");
    await other.waitForSelector(".saveError");
    expect((await state()).name).toBe("Saved elsewhere");
  } finally {
    await other.close();
  }
}, 15000);

test("96% printer correction preserves 5 mm spacing and a 100 mm ruler in PDFs and direct print", async () => {
  await click("#add");
  await click("[data-open-dialog=printer]");
  await click(".calibration summary");
  await click(".calibration button:nth-child(2)");
  await page.evaluate(() => {
    const proto = HTMLIFrameElement.prototype;
    const get = Object.getOwnPropertyDescriptor(proto, "contentWindow").get;
    Object.defineProperty(proto, "contentWindow", {
      get() {
        const win = get.call(this);
        win.print = () => {
          window.printRequested = true;
        };
        return win;
      },
    });
  });
  await click("#printPattern");
  await page.waitForFunction(() => window.printRequested);
  const [pitch, ruler] = await page.evaluate(() => {
    const svg = document
      .querySelector("iframe")
      .contentDocument.querySelector("svg");
    const centers = [
      ...new Set(
        Array.from(
          svg.querySelectorAll("circle"),
          (c) => +c.getAttribute("cx"),
        ),
      ),
    ].sort((a, b) => a - b);
    return [centers[1] - centers[0], svg.querySelector("path").getBBox().width];
  });
  expect(pitch * 0.96).toBeCloseTo(5, 3);
  expect(ruler * 0.96).toBeCloseTo(100, 3);
  await page.reload();
  await page.waitForSelector("#cv");
  expect((await state()).printerScale).toBe(96);
  for (const id of ["pdf1", "pdf2"]) {
    await click("[data-open-dialog=exporter]");
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      click("#" + id),
    ]);
    const pdf = await Bun.file(await file.path()).bytes();
    const raw = Buffer.from(pdf).toString("latin1");
    checkPage(raw, 1);
    checkDimensions(pdfOperators(raw), 0.96);
  }
}, 30000);

function checkPage(raw, ratio) {
  const box = raw.match(/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
  const [short, long] = box
    .slice(1)
    .map((n) => (Number(n) * 25.4) / 72)
    .sort((a, b) => a - b);
  expect(short).toBeCloseTo(210 * ratio, 2);
  expect(long).toBeCloseTo(297 * ratio, 2);
}
function pdfOperators(raw) {
  const stream = /\/Filter \/FlateDecode >>\nstream\n/.exec(raw);
  const start = stream.index + stream[0].length;
  const ops = new TextDecoder().decode(
    inflateSync(
      Buffer.from(raw, "latin1").slice(
        start,
        raw.indexOf("\nendstream", start),
      ),
    ),
  );

  return ops;
}
function checkDimensions(ops, ratio) {
  const line = ops.match(
    /0 0 0 RG 0.5 w ([\d.]+) [\d.]+ m ([\d.]+) [\d.]+ l S/,
  );
  expect((((+line[2] - line[1]) * 25.4) / 72) * ratio).toBeCloseTo(100, 2);
  const centers = [
    ...ops.matchAll(/[\d.]+ [\d.]+ m (?:[\d.]+ ){4}([\d.]+) [^\n]+? c h [BS]/g),
  ].map((m) => Number(m[1]));
  expect((((centers[1] - centers[0]) * 25.4) / 72) * ratio).toBeCloseTo(5, 2);
}
