// Accessibility audit with axe-core in a real (headless) Chrome.
// Usage:  npm run build && npm run preview   (in one terminal)
//         npm run audit:a11y                  (in another terminal)
// Writes docs/axe-report.md and docs/axe-report.json.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import puppeteer from 'puppeteer-core';

const require = createRequire(import.meta.url);
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const URL = process.env.APP_URL ?? 'http://localhost:4173/';
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 900 });

async function runAxe(name) {
  await page.evaluate(axeSource);
  const result = await page.evaluate(() =>
    window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }),
  );
  const violations = result.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.length,
  }));
  return { name, passes: result.passes.length, violations };
}

const clickButton = (text) =>
  page.evaluate((t) => {
    [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t).click();
  }, text);

const reports = [];
await page.goto(URL);
await page.evaluate(() => localStorage.clear());
await page.goto(URL);
await page.waitForSelector('[data-card-main]');

reports.push(await runAxe('Board - light theme'));

await page.click('[data-card-main]');
await page.waitForSelector('[role="dialog"]');
reports.push(await runAxe('Activity detail modal (lazy loaded)'));
await page.keyboard.press('Escape');

await clickButton('☾ Dark mode');
reports.push(await runAxe('Board - dark theme'));
await clickButton('☀ Light mode');

await clickButton('Seed 520 activities');
await clickButton('Replace');
await page.waitForSelector('[data-card-main]');
reports.push(await runAxe('Board with 520 activities (virtualized)'));

await browser.close();

// ----- write the report -----
const serious = reports.flatMap((r) =>
  r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
);
let md = `# axe-core accessibility audit\n\n`;
md += `- Date: ${new Date().toISOString()}\n- Tool: axe-core (WCAG 2.0/2.1 A + AA + best practices)\n`;
md += `- **Critical / serious issues: ${serious.length}**\n\n`;
for (const r of reports) {
  md += `## ${r.name}\n\nRules passed: ${r.passes}. Violations: ${r.violations.length}\n\n`;
  if (r.violations.length) {
    md += `| Rule | Impact | Nodes | Description |\n|---|---|---|---|\n`;
    for (const v of r.violations) md += `| ${v.id} | ${v.impact} | ${v.nodes} | ${v.help} |\n`;
    md += '\n';
  }
}
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/axe-report.md', md);
fs.writeFileSync('docs/axe-report.json', JSON.stringify(reports, null, 2));
console.warn(md);
process.exit(serious.length > 0 ? 1 : 0);
