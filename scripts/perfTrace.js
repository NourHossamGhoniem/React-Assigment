// Performance check with the 520-activity dataset, in a real headless Chrome.
// Usage:  npm run build && npm run preview     (in one terminal)
//         npm run perf                          (in another terminal)
// Writes docs/performance-trace.json (open it in Chrome DevTools > Performance > "Load profile"),
// docs/performance-metrics.json and docs/screenshots/board-520.png
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const URL = process.env.APP_URL ?? 'http://localhost:4173/';
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 900 });

await page.goto(URL);
await page.evaluate(() => localStorage.clear());
await page.goto(URL);
await page.waitForSelector('[data-card-main]');

// Seed 520 activities through the UI
const clickButton = (text) =>
  page.evaluate((t) => {
    [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t).click();
  }, text);
await clickButton('Seed 520 activities');
await clickButton('Replace');
await page.waitForFunction(
  () => document.title && document.querySelectorAll('[data-card-main]').length > 0,
);
await new Promise((r) => setTimeout(r, 500));

// Time from an action until the browser has painted the result (two animation frames).
const timeIt = (action) =>
  page.evaluate(async (code) => {
    const start = performance.now();
    new Function(code)();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return Math.round((performance.now() - start) * 10) / 10;
  }, action);

const typeInSearch = (text) => `
  const input = document.getElementById('search');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, ${JSON.stringify(text)});
  input.dispatchEvent(new Event('input', { bubbles: true }));`;

const dragFirstCardToNextDay = `
  const sections = document.querySelectorAll('main section[aria-label]');
  const handle = sections[0].querySelector('[draggable="true"]');
  const target = sections[1].querySelector('[data-activity-id]');
  const dt = new DataTransfer();
  handle.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
  target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));`;

const toggleFoodTag = `
  [...document.querySelectorAll('button[aria-pressed]')].find((b) => b.textContent === 'Food').click();`;

fs.mkdirSync('docs/screenshots', { recursive: true });
await page.screenshot({ path: 'docs/screenshots/board-520.png' });

const stats = await page.evaluate(() => ({
  activitiesInData: Object.keys(
    JSON.parse(localStorage.getItem('smart-trip-planner:data')).present.activities,
  ).length,
  cardsInDom: document.querySelectorAll('[data-activity-id]').length,
  domNodes: document.getElementsByTagName('*').length,
}));

await page.tracing.start({ path: 'docs/performance-trace.json', screenshots: true });
const metrics = {
  'Type 1 character in search (m)': await timeIt(typeInSearch('m')),
  'Type full query "museum"': await timeIt(typeInSearch('museum')),
  'Clear search': await timeIt(typeInSearch('')),
  'Toggle "Food" tag filter': await timeIt(toggleFoodTag),
  'Toggle "Food" tag filter off': await timeIt(toggleFoodTag),
  'Drag & drop a card to another day': await timeIt(dragFirstCardToNextDay),
};
await page.tracing.stop();
await browser.close();

const report = { date: new Date().toISOString(), ...stats, interactionTimesMs: metrics };
fs.writeFileSync('docs/performance-metrics.json', JSON.stringify(report, null, 2));
console.warn(report);
