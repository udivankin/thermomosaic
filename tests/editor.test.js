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
  page = await browser.newPage({ locale: "en-US" });
  page.setDefaultTimeout(4000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (!response.ok()) errors.push(response.url());
  });
  await page.goto(new URL(base, server.url).href);
  await page.waitForSelector("#gal button");
});
afterEach(async () => {
  await page?.close();
  expect(errors).toEqual([]);
});
const click = (selector) => page.locator(selector).first().click();
const state = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("pyssla-mosaic")));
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
  await click("#settings .primary");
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
      () => JSON.parse(localStorage.getItem("pyssla-mosaic")).name === "tiger",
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
    expect(
      await Bun.file(await file.path())
        .slice(0, 5)
        .text(),
    ).toBe("%PDF-");
  }
}, 50000);
