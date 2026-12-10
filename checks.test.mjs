import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareReport, inspectDocument } from './checks.mjs';

test('compares findings by profile, rule and selector', () => {
  const known = { rule: 'overflow', selector: '#body' };
  const newer = { rule: 'clipped', selector: 'p' };
  const base = { scans: [{ profile: 'ar-mobile', issues: [known] }] };
  const now = { scans: [{ profile: 'ar-mobile', issues: [known, newer] }, { profile: 'ar-desktop', issues: [known] }] };
  assert.deepEqual(compareReport(base, now), [{ ...newer, profile: 'ar-mobile' }, { ...known, profile: 'ar-desktop' }]);
});

test('browser smoke detects fixture rules when an executable is configured', { skip: !process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }, async () => {
  const { chromium } = await import('playwright');
  const { readFile } = await import('node:fs/promises');
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.setContent(await readFile(new URL('./examples/demo/ar.html', import.meta.url), 'utf8'));
    const result = await page.evaluate(inspectDocument, 20);
    assert.equal(result.direction, 'rtl');
    assert.deepEqual(new Set(result.issues.map(finding => finding.rule)), new Set(['horizontal-overflow', 'arabic-text-clipped', 'directional-icon']));
  } finally { await browser.close(); }
});
