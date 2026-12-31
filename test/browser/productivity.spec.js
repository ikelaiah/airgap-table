"use strict";
const fs = require("node:fs/promises");
const { test, expect, phone } = require("./fixtures");

const open = (page, id) => page.locator('[data-dialog="' + id + '"]').click();

async function importFile(page, name, text) {
  await open(page, "import");
  await page.locator("#file").setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
  await page.locator("#import .primary").click();
}

async function download(page, type) {
  await open(page, "export");
  await page.locator("#file-format").selectOption(type);
  const pending = page.waitForEvent("download");
  await page.locator("#export .primary").click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe("table." + type);
  return fs.readFile(await file.path(), "utf8");
}

test.beforeEach(async ({ page, context }) => {
  await page.goto("/");
  await context.setOffline(true);
});

test("UTF-8 files import and download offline in all three formats", async ({ page }) => {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  const original = await page.locator("#md").inputValue();
  const csv = 'Product,Cost\r\n"Tea, 日本",2\r\nCoffee,10\r\n';
  await importFile(page, "inventory.CSV", "\uFEFF" + csv);
  await expect(page.getByLabel("Row 1 column A")).toHaveText("Tea, 日本");
  expect(await download(page, "csv")).toBe(csv);
  const tsv = await download(page, "tsv");
  expect(tsv).toBe("Product\tCost\r\nTea, 日本\t2\r\nCoffee\t10\r\n");
  await page.locator("#undo").click();
  await expect(page.locator("#md")).toHaveValue(original);
  await importFile(page, "inventory.tsv", tsv);
  const markdown = await download(page, "md");
  expect(markdown).toBe(await page.locator("#md").inputValue());
  await importFile(page, "inventory.md", markdown);
  await expect(page.getByLabel("Row 2 column B")).toHaveText("10");
  await expect(page.locator("#privacy")).toHaveText("Offline & private");
  expect(requests).toEqual([]);
});

test("invalid files leave the current table intact", async ({ page }) => {
  const before = await page.locator("#md").inputValue();
  for (const [name, data] of [["bad.txt", "a"], ["empty.csv", "  "], ["bad.md", [255]]]) {
    await importFile(page, name, data);
    await expect(page.locator("#file-error")).not.toBeEmpty();
    await page.keyboard.press("Escape");
    await expect(page.locator("#md")).toHaveValue(before);
    await expect(page.locator("#undo")).toBeDisabled();
  }
});

test("sort, filter, export, clear and keep use the right rows and support undo", async ({ page }) => {
  await importFile(page, "items.csv", "Item,Qty\nApple,20\nPear,1\nApricot,3");
  await open(page, "sort");
  await page.locator("#sort-column").selectOption("1");
  await page.locator("#sort .primary").click();
  await expect(page.getByLabel("Row 1 column A")).toHaveText("Pear");
  const sorted = await page.locator("#md").inputValue();
  async function filter() {
    await open(page, "filter");
    await page.locator("#filter-column").selectOption("0");
    await page.locator("#contains").fill("ap");
    await page.locator("#filter .primary").click();
  }
  await filter();
  await expect(page.locator("#md")).not.toBeEditable();
  await expect(page.locator("#preview-count")).toContainText("2 of 3");
  expect(await download(page, "csv")).toBe("Item,Qty\r\nApricot,3\r\nApple,20\r\n");
  await page.locator("#clear-filter").click();
  await expect(page.locator("#md")).toHaveValue(sorted);
  await filter();
  await page.locator("#keep").click();
  await expect(page.locator("#md")).not.toHaveValue(/Pear/);
  await page.locator("#undo").click();
  await expect(page.locator("#md")).toHaveValue(sorted);
  await page.locator("#undo").click();
  await expect(page.getByLabel("Row 1 column A")).toHaveText("Apple");
});

test("find, navigate and replace one or all with undo", async ({ page }) => {
  await importFile(page, "items.csv", "Item,Qty\nTea,20\ntea,1");
  await open(page, "find");
  await page.locator("#query").fill("tea");
  await page.locator("#next").click();
  await page.locator("#next").click();
  await page.locator("#go").click();
  await expect(page.getByLabel("Row 2 column A")).toBeFocused();
  await open(page, "find");
  await page.locator("#replacement").fill("$1|");
  await page.locator("#next").click();
  await page.locator("#replace").click();
  await expect(page.locator("#location")).toContainText("Row 2");
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Row 1 column A")).toHaveText("$1|");
  await page.locator("#undo").click();
  await open(page, "find");
  await page.locator("#next").click();
  await page.locator("#replace-all").click();
  await expect(page.getByLabel("Row 2 column A")).toHaveText("$1|");
  await page.locator("#undo").click();
  await expect(page.getByLabel("Row 1 column A")).toHaveText("Tea");
  await expect(page.getByLabel("Row 2 column A")).toHaveText("tea");
});

test("resize columns and panes by pointer or keyboard without changing data", async ({ page }) => {
  const before = await page.locator("#md").inputValue();
  for (const [handle, target] of [["#split", "#table-pane"], [".colctl .resize", ".colctl"]]) {
    const grip = page.locator(handle).first();
    const width = () => page.locator(target).first().evaluate(el => el.offsetWidth);
    const start = await width();
    await grip.press("ArrowRight");
    expect(await width()).toBeGreaterThan(start);
    await grip.press("Home");
    expect(await width()).toBe(start);
    const box = await grip.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + 55, box.y + 10, { steps: 4 });
    await page.mouse.up();
    expect(await width()).toBeGreaterThan(start + 30);
  }
  await expect(page.locator("#md")).toHaveValue(before);
  await expect(page.locator("#undo")).toBeDisabled();
});

test.describe("mobile", () => {
  test.use(phone);
  test("wipe clears filters, search inputs, dynamic column names and history", async ({ page }) => {
    await importFile(page, "data.tsv", "Private\tQty\nTea\t1");
    await open(page, "find");
    await page.locator("#query").fill("Tea");
    await page.locator("#next").click();
    await page.keyboard.press("Escape");
    await open(page, "filter");
    await page.locator("#contains").fill("missing");
    await page.locator("#filter .primary").click();
    await expect(page.locator("#keep")).toBeDisabled();
    await page.locator("#wipe").tap();
    await page.locator("#wipe").tap();
    await expect(page.locator("#preview")).toBeHidden();
    await expect(page.locator("#undo")).toBeDisabled();
    for (const id of ["query", "replacement", "contains", "md", "file"]) {
      await expect(page.locator("#" + id)).toHaveValue("");
    }
    await expect(page.locator("#filter-column")).toBeEmpty();
    await expect(page.locator("#context")).toBeEmpty();
  });
});

test("large files sort, filter and export beyond the virtual window", async ({ page }) => {
  const lines = Array.from({ length: 100000 }, (_, i) => "Item " + i + "," + i);
  await importFile(page, "large.csv", "Item,Qty\n" + lines.join("\n"));
  await expect(page.locator("#import")).toBeHidden();
  await expect(page.locator(".grid")).toHaveAttribute("aria-rowcount", "100002", { timeout: 15000 });
  await expect(page.locator("#copy")).toBeEnabled({ timeout: 15000 });
  await open(page, "sort");
  await page.locator("#sort-column").selectOption("1");
  await page.locator("#direction").selectOption("desc");
  await page.locator("#sort .primary").click();
  await expect(page.getByLabel("Row 1 column A")).toHaveText("Item 99999");
  await expect(page.locator("#copy")).toBeEnabled({ timeout: 15000 });
  await open(page, "filter");
  await page.locator("#contains").fill("Item 9");
  await page.locator("#filter .primary").click();
  await expect(page.locator("#copy")).toBeEnabled({ timeout: 15000 });
  const rows = (await download(page, "md")).trimEnd().split("\n");
  expect(rows).toHaveLength(11113);
  expect(rows.at(-1)).toMatch(/Item 9 +\| 9 +\|/);
  await page.locator("#clear-filter").click();
  await expect(page.locator(".grid")).toHaveAttribute("aria-rowcount", "100002");
});
