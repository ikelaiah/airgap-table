"use strict";
const { test, expect, phone } = require("./fixtures");
const axe = require("axe-core");

async function audit(page, state) {
  const issues = await page.evaluate(async () => {
    const results = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      resultTypes: ["violations"],
    });
    if (!results.passes.length) throw new Error("No accessibility checks passed");
    return results.violations.map(({ id, nodes }) => ({
      id, count: nodes.length, target: nodes[0].target, reason: nodes[0].failureSummary,
    }));
  });
  expect.soft(issues, state).toEqual([]);
}

for (const [name, options] of [["desktop", {}], ["mobile", phone]]) {
  test.describe(name, () => {
    test.use(options);
    for (const theme of ["light", "dark"]) {
      test("WCAG A/AA checks in " + theme + " mode", async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await page.goto("/");
        await page.evaluate(axe.source);
        await audit(page, "editor");
        await page.getByLabel("Row 1 column A").press("Shift+ArrowDown");
        await audit(page, "selection");
        await page.keyboard.press("Shift+F10");
        await expect(page.locator("#bulk")).toBeVisible();
        await audit(page, "range actions");
        await page.keyboard.press("Escape");
        await page.locator("#select-range").click();
        if (name === "mobile") {
          await page.locator("#table-tab").press("ArrowRight");
          await expect(page.locator("#md-tab")).toBeFocused();
          await audit(page, "Markdown tab");
        }
        for (const id of ["create", "paste", "verify", "keys", "import", "export", "sort", "filter", "find"]) {
          const trigger = page.locator('[data-dialog="' + id + '"]');
          await trigger.press("Enter");
          await expect(page.getByRole("dialog")).toBeVisible();
          await audit(page, id);
          await page.keyboard.press("Escape");
          await expect(trigger).toBeFocused();
        }
      });
    }
  });
}
