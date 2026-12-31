"use strict";
const { test, expect, paste } = require("./fixtures");

async function expectNoStorage(page) {
  expect(await page.context().cookies()).toEqual([]);
  expect(await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    databases: await indexedDB.databases(),
    caches: await caches.keys(),
    workers: (await navigator.serviceWorker.getRegistrations()).length,
  }))).toEqual({ local: 0, session: 0, databases: [], caches: [], workers: 0 });
}

test("only bundled files load, editing works offline and nothing persists", async ({ page, context, baseURL }) => {
  const remaining = new Set(["/", "/css/style.css", "/js/core.js", "/js/app.js"].map(path => baseURL + path));
  const unexpected = [];
  await context.route("**/*", route => {
    const req = route.request();
    if (req.method() === "GET" && remaining.delete(req.url())) return route.continue();
    unexpected.push(req.url());
    return route.abort();
  });
  page.on("websocket", socket => unexpected.push(socket.url()));
  const response = await page.goto("/");
  expect(remaining.size).toBe(0);
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(response.headers()["permissions-policy"]).toContain("clipboard-read=()");
  await expectNoStorage(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Paste data" }).click();
  const literal = '<img src="sample.png">';
  await page.locator("#input").fill("Item,Qty\n" + literal + ",2");
  await page.getByRole("button", { name: "Import table" }).click();
  await expect(page.getByLabel("Row 1 column A")).toHaveText(literal);
  await expect(page.locator("img")).toHaveCount(0);
  await expect(page.locator("#input")).toHaveValue("");
  await page.getByLabel("Row 1 column B").fill("17");
  await expect(page.locator("#md")).toHaveValue(/17/);
  await expectNoStorage(page);
  await page.locator("#wipe").click();
  await expect(page.locator("#md")).toHaveValue(/17/);
  await page.getByRole("button", { name: "Confirm wipe" }).click();
  await expect(page.locator("#md")).toHaveValue("");
  await expect(page.locator(".cell")).toHaveCount(0);
  await expect(page.locator("#undo")).toBeDisabled();
  await expect(page.locator("#redo")).toBeDisabled();
  await page.keyboard.press("Control+z");
  await expect(page.locator("#md")).toHaveValue("");
  await expect(page.locator("#privacy")).toHaveText("Offline & private");
  await expectNoStorage(page);
  expect(unexpected).toEqual([]);
});

test("both policies restrict connections and blocked requests surface a lasting warning", async ({ page }) => {
  const response = await page.goto("/");
  const meta = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  for (const policy of [meta, response.headers()["content-security-policy"]]) {
    const directives = policy.split(";").map(s => s.trim());
    for (const name of ["default-src", "connect-src", "base-uri", "form-action"]) {
      expect(directives).toContain(name + " 'none'");
    }
  }
  // Probe a local, allowed file. CSP must reject fetch before it reaches the server.
  const requests = [];
  page.on("request", req => requests.push(req.url()));
  const blocked = await page.evaluate(() => fetch("/index.html").then(() => false, () => true));
  expect(blocked).toBe(true);
  await expect(page.locator("#privacy")).toHaveText("Check privacy");
  await paste(page.getByLabel("Row 1 column A"), "Tea\t3");
  await expect(page.locator("#privacy")).toHaveText("Check privacy");
  await page.locator("#verify-toggle").click();
  await expect(page.locator("#net-sub")).toContainText("blocked by policy");
  expect(requests).toEqual([]);
});

test("the local server only exposes app assets", async ({ request }) => {
  for (const path of ["/package.json", "/serve.js", "/README.md", "/test/core.test.js"]) {
    expect((await request.get(path)).status()).toBe(404);
  }
  expect((await request.post("/")).status()).toBe(404);
});
