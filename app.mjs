const get = id => document.getElementById(id);
const status = get('status');
const select = get('profile');
let report, sample = false, generation = 0;

function render() {
  const scan = report?.scans[Number(select.value)];
  if (!scan) return;
  get('findings').replaceChildren();
  status.textContent = `${scan.issues.length} ملاحظة · ${scan.width} × ${scan.height} · ${scan.direction}` + (scan.limited ? ' · الفحص وصل للحد الأقصى' : '');
  for (const finding of scan.issues) {
    const entry = document.createElement('details');
    const title = document.createElement('summary');
    title.dir = 'ltr';
    title.textContent = finding.rule + ' · ' + finding.selector;
    title.className = finding.severity === 'error' ? 'bad' : '';
    const detail = document.createElement('p');
    detail.dir = 'auto';
    detail.textContent = finding.detail;
    entry.append(title, detail);
    get('findings').append(entry);
  }
  get('proof').hidden = !sample;
  if (sample) get('shot').src = './demo/' + scan.screenshot;
}

async function load(source, isSample) {
  const current = ++generation;
  try {
    const data = await source();
    if (current !== generation) return;
    if (data.version !== 1 || !Array.isArray(data.scans) || !data.scans.length || data.scans.length > 20
      || data.scans.some(scan => !scan || !Array.isArray(scan.issues) || scan.issues.length > 200 || scan.issues.some(issue => !issue))) {
      throw new Error('Invalid audit report');
    }
    report = data;
    sample = isSample;
    select.replaceChildren(...report.scans.map((scan, index) => new Option(scan.profile, index)));
    render();
  } catch {
    if (current !== generation) return;
    status.textContent = 'تعذّر فتح التقرير. اختر ملف report.json الناتج من الأداة.';
    report = undefined;
    select.replaceChildren();
    get('findings').replaceChildren();
    get('proof').hidden = true;
  }
}

const example = () => load(async () => {
  const response = await fetch('./demo/report.json');
  if (!response.ok) throw new Error();
  return response.json();
}, true);
get('example').onclick = example;
get('file').onchange = event => {
  const [file] = event.target.files;
  if (file) load(async () => {
    if (file.size > 2_000_000) throw new Error();
    return JSON.parse(await file.text());
  }, false);
};
select.onchange = render;
example();
