# Arabic UI Quality

Audit a running Arabic or English web interface in Chromium, capture screenshot evidence and identify new layout regressions relative to a previous report.

[Interactive report](https://iaymaan.github.io/arabic-ui-quality/) · [Arabic fixture](examples/demo/ar.html)

## CLI

Requires Node.js 22+. Run the app you want to audit in a separate terminal.

```sh
npm ci
npx playwright install chromium
node audit.mjs --ar http://localhost:3000/ar --en http://localhost:3000/en --out artifacts
node audit.mjs --ar http://localhost:3000/ar --baseline saved/report.json --fail-on error
```

The Arabic and optional English URLs should serve the requested locale. Each is checked at 390 × 844 and 1440 × 900. The tool writes `report.json` and screenshot PNGs. Report-only runs exit 0; `--fail-on error` or `--fail-on warning` exits 1 when the selected threshold is met by a new finding. Execution errors exit 2.

## Rules

- `document-direction` verifies root direction against the selected locale.
- `horizontal-overflow` detects oversize document width.
- `arabic-text-clipped` flags Arabic text directly inside visibly clipped containers. Use `data-auiq-ignore` on intentional clipping. This heuristic does not inspect pseudo-elements, shadow trees or nested frames.
- `directional-icon` checks marked icons. Set `data-auiq-direction="forward"` or `"back"` and `data-auiq-facing="left"` or `"right"` to describe the intrinsic direction. A horizontal CSS mirror on that element reverses its facing.

Baseline matching uses the profile, rule and CSS selector. Prefer stable element IDs for consistent comparisons. Screenshots exclude offscreen content. Reports and images may contain page content, so only scan pages suitable for your CI artifacts.

## GitHub Actions

Run after starting your web server and verifying it is ready.

```yaml
- uses: iAymaan/arabic-ui-quality@main
  with:
    ar: http://localhost:3000/ar
    en: http://localhost:3000/en
    fail-on: error
```

The URLs, optional baseline path, and gate are Action inputs; this action does not require a secret. Run the audit only on pages you are authorized to review. The action uploads JSON and screenshots even when findings fail the job. Use the Pages viewer to inspect a JSON report; view screenshots from the artifact archive separately.

## بالعربي

الفحص يقيس اتجاه الصفحة، والتمرير الأفقي، وقصّ النص، واتجاه الأيقونات المعلّمة. جرّب التقرير التجريبي ثم شغّل الأداة على واجهتك. رخصة MIT.
