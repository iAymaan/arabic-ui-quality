export function inspectDocument(limit) {
  const root = document.documentElement;
  const direction = getComputedStyle(root).direction;
  const issues = [];
  const arabic = /\p{Script=Arabic}/u;
  const tolerance = 2;
  function selector(node) {
    const parts = [];
    for (let item = node; item instanceof Element; item = item.parentElement) {
      if (item.id && document.querySelectorAll('#' + CSS.escape(item.id)).length === 1) {
        parts.unshift('#' + CSS.escape(item.id));
        break;
      }
      const index = item.parentElement ? [...item.parentElement.children].indexOf(item) + 1 : 1;
      parts.unshift(item.localName + ':nth-child(' + index + ')');
    }
    return parts.join(' > ');
  }
  function add(rule, severity, node, detail) {
    if (issues.length >= limit) return;
    const box = node.getBoundingClientRect();
    issues.push({
      rule, severity, selector: selector(node), detail,
      box: { x: Math.round(box.left + scrollX), y: Math.round(box.top + scrollY), width: Math.round(box.width), height: Math.round(box.height) },
    });
  }
  const excess = root.scrollWidth - root.clientWidth;
  if (excess > tolerance) add('horizontal-overflow', 'error', root, 'Document exceeds the viewport by ' + excess + ' px.');
  let visited = 0;
  for (const element of document.querySelectorAll('body *')) {
    if (++visited > 12000 || issues.length >= limit) break;
    if (element.closest('[data-auiq-ignore]')) continue;
    if (!element.getClientRects().length) continue;
    const css = getComputedStyle(element);
    if (css.visibility !== 'visible' || css.opacity === '0') continue;
    const directText = [...element.childNodes].some(node => node.nodeType === 3 && arabic.test(node.nodeValue));
    const clips = value => value === 'hidden' || value === 'clip';
    if (directText && element.clientWidth > 0 && element.clientHeight > 0
      && ((clips(css.overflowX) && element.scrollWidth - element.clientWidth > tolerance)
        || (clips(css.overflowY) && element.scrollHeight - element.clientHeight > tolerance))) {
      add('arabic-text-clipped', 'warning', element, 'Arabic text can extend past a clipped element.');
    }
    const expected = element.getAttribute('data-auiq-direction');
    if (expected === 'forward' || expected === 'back') {
      const actual = element.getAttribute('data-auiq-facing');
      const shouldFace = (expected === 'forward') === (css.direction === 'ltr') ? 'right' : 'left';
      if (actual === 'left' || actual === 'right') {
        const mirrored = css.transform !== 'none' && new DOMMatrixReadOnly(css.transform).m11 < 0;
        const visibleFacing = mirrored ? (actual === 'left' ? 'right' : 'left') : actual;
        if (visibleFacing !== shouldFace) add('directional-icon', 'warning', element, 'Expected the annotated icon to face ' + shouldFace + '.');
      }
    }
  }
  return { direction, issues, limited: visited > 12000 || issues.length >= limit };
}

export function compareReport(previous, current) {
  const issueKey = (scan, issue) => JSON.stringify([scan.profile, issue.rule, issue.selector]);
  const existing = new Set(previous?.scans.flatMap(scan => scan.issues.map(issue => issueKey(scan, issue))) ?? []);
  return current.scans.flatMap(scan => scan.issues.filter(issue => !existing.has(issueKey(scan, issue)))
    .map(issue => ({ ...issue, profile: scan.profile })));
}
