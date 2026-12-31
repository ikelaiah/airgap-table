"use strict";
const { defineConfig } = require("@playwright/test");

const baseURL = "http://127.0.0.1:8788";

module.exports = defineConfig({
  testDir: "test/browser",
  forbidOnly: true,
  workers: 1,
  reporter: process.env.GITHUB_ACTIONS ? [["list"], ["github"]] : "list",
  use: {
    baseURL,
    browserName: "chromium",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "node serve.js",
    env: { PORT: "8788" },
    url: baseURL,
    reuseExistingServer: false,
  },
});
