#!/usr/bin/env node
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { inspectDocument, compareReport } from './checks.mjs';

const profiles = [
  { name: 'ar-mobile', locale: 'ar', dir: 'rtl', width: 390, height: 844 },
  { name: 'ar-desktop', locale: 'ar', dir: 'rtl', width: 1440, height: 900 },
  { name: 'en-mobile', locale: 'en', dir: 'ltr', width: 390, height: 844 },
  { name: 'en-desktop', locale: 'en', dir: 'ltr', width: 1440, height: 900 },
];
const usage = 'node audit.mjs --ar <url> [--en <url>] [--out artifacts] [--baseline report.json] [--fail-on error|warning]';
function target(value) {
  const url = URL.parse(value ?? '');
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error(usage);
  return url;
}

async function main() {
  const { values } = parseArgs({ options: {
    ar: { type: 'string' }, en: { type: 'string' }, out: { type: 'string', default: 'artifacts' },
    baseline: { type: 'string' }, 'fail-on': { type: 'string' }, help: { type: 'boolean' },
  } });
  if (values.help) { console.log(usage); return; }
  if (values['fail-on'] && !['warning', 'error'].includes(values['fail-on'])) throw new Error(usage);
  const urls = { ar: target(values.ar), en: values.en && target(values.en) };
  const previous = values.baseline ? JSON.parse(await readFile(values.baseline, 'utf8')) : undefined;
  if (previous && (previous.version !== 1 || !Array.isArray(previous.scans))) throw new Error('Invalid baseline report.');
  const report = { version: 1, generatedAt: new Date().toISOString(), scans: [] };
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  try {
    await mkdir(values.out, { recursive: true });
    for (const profile of profiles) {
      const url = urls[profile.locale];
      if (!url) continue;
      const context = await browser.newContext({
        locale: profile.locale, viewport: { width: profile.width, height: profile.height }, reducedMotion: 'reduce',
      });
      try {
        const page = await context.newPage();
        const response = await page.goto(url.href, { waitUntil: 'load', timeout: 18000 });
        if (!response?.ok()) throw new Error(`Could not load ${profile.name}: HTTP ${response?.status() ?? 'unknown'}`);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        const { direction, issues, limited } = await page.evaluate(inspectDocument, 150);
        if (direction !== profile.dir) {
          issues.unshift({ rule: 'document-direction', severity: 'error', selector: 'html', detail: `Expected ${profile.dir.toUpperCase()}, got ${direction.toUpperCase()}.` });
        }
        const screenshot = `${profile.name}.png`;
        await page.screenshot({ path: join(values.out, screenshot), animations: 'disabled', timeout: 15000 });
        report.scans.push({ profile: profile.name, width: profile.width, height: profile.height, direction, screenshot, issues, limited });
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  report.regressions = compareReport(previous, report);
  await writeFile(join(values.out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  const notices = report.scans.reduce((count, scan) => count + scan.issues.length, 0);
  console.log(`${report.scans.length} profiles; ${notices} findings; ${report.regressions.length} new; report ${join(values.out, 'report.json')}`);
  if (values['fail-on'] && report.regressions.some(issue => issue.severity === 'error' || values['fail-on'] === 'warning')) {
    process.exitCode = 1;
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 2; });
