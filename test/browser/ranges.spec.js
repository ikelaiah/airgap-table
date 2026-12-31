"use strict";
const { test, expect, phone, paste } = require("./fixtures");

const cell = (page, name) => page.getByLabel("Row " + name.slice(1) + " column " + name[0], { exact: true });
async function range(page, from = "A1", to = "B2") {
  await cell(page, from).click();
  await cell(page, to).click({ modifiers: ["Shift"] });
}
async function action(page, op) {
  await page.locator("#range-actions").click();
  await page.locator('[data-op="' + op + '"]').click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  if (await page.locator("#md-tab").isVisible()) await page.locator("#md-tab").click();
  await page.locator("#md").fill("Item,Qty,Price\nTea,2,3\nJam,4,5\nOil,6,7");
  await page.locator("#format").click();
  if (await page.locator("#table-tab").isVisible()) await page.locator("#table-tab").click();
});

test("extend and shrink with keys, fill in both directions, clear and undo", async ({ page }) => {
  await cell(page, "C2").click();
  const key = key => page.keyboard.press(key);
  await key("Shift+ArrowLeft");
  await key("Shift+ArrowUp");
  await expect(page.locator(".selected")).toHaveCount(4);
  await expect(page.locator("#stats")).toHaveText("4 cells · Sum 14 · Average 3.5");
  await key("Shift+ArrowRight");
  await expect(page.locator(".selected")).toHaveCount(2);
  await key("Shift+ArrowLeft");
  await key("Control+d");
  await expect(cell(page, "C2")).toHaveText("3");
  await key("Control+z");
  await range(page, "B1", "C2");
  await key("Control+r");
  await expect(cell(page, "C2")).toHaveText("4");
  await range(page);
  await key("Delete");
  await expect(cell(page, "A1")).toBeEmpty();
  await expect(cell(page, "B2")).toBeEmpty();
  await key("Control+z");
  await expect(cell(page, "B2")).toHaveText("4");
  await key("Control+y");
  await expect(cell(page, "B2")).toBeEmpty();
});

test("mouse drag, cut as TSV and paste back, including a repeated scalar", async ({ page }) => {
  const start = await cell(page, "A1").boundingBox(), end = await cell(page, "B2").boundingBox();
  await page.mouse.move(start.x + 10, start.y + 10);
  await page.mouse.down();
  await page.mouse.move(end.x + 10, end.y + 10, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator(".selected")).toHaveCount(4);
  const text = await page.evaluate(() => {
    const clipboardData = new DataTransfer();
    document.activeElement.dispatchEvent(new ClipboardEvent("cut", { clipboardData, bubbles: true, cancelable: true }));
    return clipboardData.getData("text/plain");
  });
  expect(text).toBe("Tea\t2\r\nJam\t4\r\n");
  await expect(cell(page, "A1")).toBeEmpty();
  await range(page, "B2", "A1");
  await paste(cell(page, "A1"), text);
  await expect(cell(page, "B2")).toHaveText("4");
  await range(page);
  await paste(cell(page, "B2"), "x|y");
  await expect(cell(page, "A1")).toHaveText("x|y");
  await expect(cell(page, "B2")).toHaveText("x|y");
});

test("bulk changes cover full rows and columns and undo as one action", async ({ page }) => {
  const original = await page.locator("#md").inputValue();
  for (const [op, address, expected] of [
    ["duplicateRows", "C4", "5"], ["duplicateCols", "D3", "6"],
    ["insertRows", "C4", ""], ["insertCols", "D3", ""],
    ["deleteRows", "C1", "7"], ["deleteCols", "A3", "7"],
  ]) {
    await range(page);
    await action(page, op);
    await expect(cell(page, address)).toHaveText(expected);
    await page.locator("#undo").click();
    await expect(page.locator("#md")).toHaveValue(original);
  }
});

test("keyboard range dialog protects headers and the last column, failed cut keeps data", async ({ page }) => {
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error("denied"); }; });
  await page.getByLabel("Header column A").press("Control+Shift+ArrowRight");
  await page.keyboard.press("Shift+F10");
  await expect(page.locator('[data-op="deleteRows"]')).toBeDisabled();
  await expect(page.locator('[data-op="deleteCols"]')).toBeDisabled();
  await page.locator('[data-op="cut"]').click();
  await expect(page.locator("#status")).toContainText("Clipboard unavailable");
  await expect(page.getByLabel("Header column A")).toHaveText("Item");
  await page.locator("#wipe").click();
  await page.locator("#wipe").click();
  await expect(page.locator("#stats")).toBeEmpty();
  await expect(page.locator("#bulk-info")).toBeEmpty();
});

test.describe("touch", () => {
  test.use(phone);
  test("select two corners with taps and fill down", async ({ page }) => {
    await page.locator("#select-range").tap();
    await cell(page, "A1").tap();
    await cell(page, "B2").tap();
    await expect(page.locator(".selected")).toHaveCount(4);
    await page.locator("#range-actions").tap();
    await page.locator('[data-op="down"]').tap();
    await expect(cell(page, "B2")).toHaveText("2");
    await expect(cell(page, "A2")).toHaveText("Tea");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

test("freeze the header and first column while scrolling, then unfreeze", async ({ page }) => {
  await paste(cell(page, "A1"), Array(60).fill("a\tb\tc\td\te\tf\tg\th").join("\n"));
  await page.locator("#freeze").click();
  const header = page.getByLabel("Header column A", { exact: true });
  const before = await header.boundingBox();
  const body = await cell(page, "A9").boundingBox();
  await page.locator("#grid-scroll").evaluate(el => { el.scrollTo(220, 330); });
  await expect.poll(async () => (await header.boundingBox()).x).toBe(before.x);
  expect((await header.boundingBox()).y).toBe(before.y);
  const after = await cell(page, "A9").boundingBox();
  expect(after.x).toBe(body.x);
  expect(after.y).toBeLessThan(body.y);
  await page.locator("#freeze").click();
  expect((await header.boundingBox()).x).toBeLessThan(before.x);
});

test("select, fill and undo across 100,000 virtual rows", async ({ page }) => {
  await paste(page.locator("#md"), "Item\tQty\n" + Array.from({ length: 100000 }, (_, i) => "Item " + i + "\t1").join("\n"));
  await expect(page.locator(".grid")).toHaveAttribute("aria-rowcount", "100002", { timeout: 15000 });
  await cell(page, "A1").press("Control+Shift+ArrowDown");
  await expect(page.locator("#stats")).toHaveText("100,000 cells");
  await expect(cell(page, "A100000")).toHaveClass(/selected/);
  expect(await page.locator(".selected").count()).toBeLessThan(100);
  await page.keyboard.press("Control+d");
  await cell(page, "A1").press("Control+Shift+ArrowDown");
  await expect(cell(page, "A100000")).toHaveText("Item 0");
  await page.keyboard.press("Control+z");
  await expect(cell(page, "A100000")).toHaveText("Item 99999");
});

test("copy preserves TSV and oversized paste cannot partially overwrite a range", async ({ page }) => {
  await page.evaluate(() => { navigator.clipboard.writeText = async text => { window.copied = text; }; });
  await range(page);
  await action(page, "copy");
  await expect.poll(() => page.evaluate(() => window.copied)).toBe("Tea\t2\r\nJam\t4\r\n");
  const original = await page.locator("#md").inputValue();
  await paste(cell(page, "B2"), Array(51).fill("X").join("\t"));
  await expect(page.locator("#status")).toHaveText("Paste exceeds the grid limit.");
  await expect(page.locator("#md")).toHaveValue(original);
  await page.keyboard.press("Escape");
  await expect(page.locator(".selected")).toHaveCount(0);
});
