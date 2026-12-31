"use strict";
const { test: base, expect } = require("@playwright/test");

const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await use(page);
    expect(errors).toEqual([]);
  },
});

const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

async function paste(target, text) {
  await target.evaluate((element, value) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", value);
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  }, text);
}

module.exports = { test, expect, phone, paste };
