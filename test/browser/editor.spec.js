"use strict";
const { test, expect, phone, paste } = require("./fixtures");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("new table, keyboard editing, spreadsheet paste and undo/redo", async ({ page }) => {
  await page.getByRole("button", { name: "New table" }).click();
  await page.locator("#cols").fill("2");
  await page.locator("#rows").fill("1");
  await page.locator("#rows").press("Enter");
  await expect(page.getByLabel("Header column A")).toBeFocused();
  await page.keyboard.type("Name");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Qty");
  await page.keyboard.press("Tab");
  const first = page.getByLabel("Row 1 column A");
  await expect(first).toBeFocused();
  await paste(first, "Tea\t2\nCoffee\t3");
  const md = page.locator("#md");
  await expect(md).toHaveValue(/\| Coffee +\| 3 +\|/);
  await page.locator("#undo").click();
  await expect(md).not.toHaveValue(/Coffee/);
  await page.locator("#redo").click();
  await expect(md).toHaveValue(/Coffee/);
  await page.locator("#align").selectOption("center");
  await expect(md).toHaveValue(/\| :-+: \| :-+: \|/);
  await page.locator("#transpose").click();
  await expect(md).toHaveValue(/Name +\| +Tea +\| +Coffee/);
});

test("immediate format, style change and copy use the latest input", async ({ page }) => {
  const md = page.locator("#md");
  await md.fill("Item,Count\nTea,2");
  await md.press("Control+Enter");
  await expect(md).toHaveValue(/\| Tea +\| 2 +\|/);
  await page.getByRole("radio", { name: "Padded" }).press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Compact" })).toBeChecked();
  await page.getByLabel("Row 1 column A").fill("Chai");
  const expected = "| Item | Count |\n| --- | --- |\n| Chai | 2 |\n";
  await expect(md).toHaveValue(expected);
  // Keep clipboard contents inside this test, even on a developer machine.
  await page.evaluate(() => {
    navigator.clipboard.writeText = async text => { window.copied = text; };
  });
  await page.locator("#copy").click();
  await expect(page.locator("#copy")).toHaveText("Copied");
  expect(await page.evaluate(() => window.copied)).toBe(expected);
});

test("keyboard users can reorder rows and leave the spreadsheet", async ({ page }) => {
  const second = page.getByLabel("Row 2 column A");
  const value = await second.innerText();
  await page.getByRole("button", { name: /Move row 2 / }).press("ArrowUp");
  const first = page.getByLabel("Row 1 column A");
  await expect(first).toHaveText(value);
  await first.press("Escape");
  await expect(page.locator("#align")).toBeFocused();
  await page.getByLabel("Header column A").press("Shift+Tab");
  await expect(page.locator(".colctl .del").last()).toBeFocused();
});

test.describe("touch", () => {
  test.use(phone);
  test("one tap reveals controls safely and both views stay synchronized", async ({ page }) => {
    const rows = page.locator("tr[data-id]");
    const count = await rows.count();
    await page.getByRole("button", { name: "Row 1 tools" }).tap();
    await expect(rows).toHaveCount(count);
    await expect(page.locator(".gutter .grip").first()).toBeFocused();
    await page.getByRole("button", { name: "Delete row 1" }).tap();
    await expect(rows).toHaveCount(count - 1);
    await page.locator("#undo").tap();
    await expect(rows).toHaveCount(count);
    await page.getByRole("tab", { name: "Markdown" }).tap();
    await page.locator("#md").fill("Fruit\tQty\nLime\t7");
    await page.locator("#format").tap();
    await page.getByRole("tab", { name: "Table" }).tap();
    await expect(page.getByLabel("Row 1 column A")).toHaveText("Lime");
    await page.getByLabel("Row 1 column B").fill("42");
    await page.locator("#md-tab").tap();
    await expect(page.locator("#md")).toHaveValue(/Lime +\| 42/);
    await page.setViewportSize({ width: 320, height: 680 });
    await expect(page.locator("#copy")).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});
