import { chromium } from "playwright";
import fs from "node:fs";

/* Some containers ship a Chromium that Playwright did not install itself, so the
   version it expects is not the version that is there. Point at the one on disk when
   there is one, and let Playwright find its own otherwise. */
const CANDIDATES = [
  process.env.CJ_CHROME,
  "/usr/bin/chromium",
  "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  "/opt/pw-browsers/chromium/chrome-linux/chrome",
].filter(Boolean);

export const EXE = CANDIDATES.find(p => { try { return fs.existsSync(p); } catch { return false; } }) || null;
export const launch = (opts = {}) =>
  chromium.launch(EXE ? { executablePath: EXE, ...opts } : opts);

export const BASE = process.env.CJ_BASE_URL || "http://127.0.0.1:8099";

// Device-only planner suites declare their mode explicitly, even when production
// cloud-config.js is connected. The override also survives service-worker reloads.
export async function cateringDeviceOnly(target) {
  await target.addInitScript(() => Object.defineProperty(window, 'CATERING_CLOUD', {
    configurable: true,
    get: () => ({provider: 'cloudflare', url: '', publishableKey: ''}),
    set: () => {}
  }));
}
export async function launchCateringDeviceOnly(options = {}) {
  const browser = await launch(options);
  const context = browser.newContext.bind(browser), page = browser.newPage.bind(browser);
  browser.newContext = async options => {const result = await context(options); await cateringDeviceOnly(result); return result;};
  browser.newPage = async options => {const result = await page(options); await cateringDeviceOnly(result); return result;};
  return browser;
}
