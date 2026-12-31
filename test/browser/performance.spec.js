"use strict";
const { test, expect, phone } = require("./fixtures");

// Generate the input in the browser to keep protocol transfer out of the budget.
async function importLargeTable(page, wipe = false) {
  await page.locator("#md").evaluate((md, wipe) => {
    const data = new DataTransfer();
    const rows = Array.from({ length: 100000 }, (_, i) => "Item " + i + "\t" + i);
    data.setData("text/plain", "Name\tValue\n" + rows.join("\n"));
    const copy = document.getElementById("copy");
    // An event queued just before paste must run while work is outstanding.
    window.yielded = false;
    setTimeout(() => { window.yielded = copy.disabled; }, 0);
    md.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    if (wipe) {
      document.getElementById("wipe").click();
      document.getElementById("wipe").click();
    }
  }, wipe);
}

for (const [name, options] of [["desktop", {}], ["mobile", phone]]) {
  test.describe(name, () => {
    test.use(options);
    test("100,000 rows yield to input and stay virtualized", async ({ page }) => {
      await page.goto("/");
      if (name === "mobile") await page.locator("#md-tab").tap();
      await importLargeTable(page);
      await expect(page.locator("#copy")).toBeEnabled({ timeout: 15000 });
      expect(await page.evaluate(() => window.yielded)).toBe(true);
      await expect(page.locator("#md-large")).toBeVisible();
      await expect(page.locator("#md")).toHaveJSProperty("readOnly", true);
      expect(await page.locator("#md").evaluate(md => md.value.trimEnd().split("\n").length)).toBe(400);
      await page.evaluate(() => {
        navigator.clipboard.writeText = async text => {
          window.copyResult = { lines: text.trimEnd().split("\n").length, last: text.trimEnd().endsWith("99999 |") };
        };
      });
      await page.locator("#copy").click();
      expect(await page.evaluate(() => window.copyResult)).toEqual({ lines: 100002, last: true });
      if (name === "mobile") await page.locator("#table-tab").tap();
      await expect(page.locator(".grid")).toHaveAttribute("aria-rowcount", "100002");
      const rows = page.locator("tbody tr[data-id]");
      await expect(page.getByLabel("Row 1 column A")).toHaveText("Item 0");
      expect(await rows.count()).toBeLessThan(100);
      await page.locator("#grid-scroll").evaluate(grid => { grid.scrollTop = grid.scrollHeight; });
      await expect(page.getByLabel("Row 100000 column A")).toHaveText("Item 99999");
      await expect(rows.last()).toHaveAttribute("aria-rowindex", "100002");
      await expect(page.getByLabel("Row 1 column A")).toHaveCount(0);
      expect(await rows.count()).toBeLessThan(100);
    });
  });
}

test("wipe cancels an in-flight import and discards its undo snapshot", async ({ page }) => {
  await page.goto("/");
  await importLargeTable(page, true);
  await expect(page.locator(".empty.wiped")).toBeVisible();
  await expect(page.locator("#md")).toHaveValue("");
  await expect(page.locator("#undo")).toBeDisabled();
  await expect(page.locator("#progress")).toBeHidden();
  await expect(page.locator("#md-large")).toBeHidden();
  await expect(page.locator("#table-pane")).toHaveJSProperty("inert", false);
});
