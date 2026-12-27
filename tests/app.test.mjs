// Run: node --test source/tests
// Runs the whole page with a stand-in for the browser and the AI: full reviews, exports, cache, Auto-Fix.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const AREAS = ['quality', 'perf', 'security', 'reliability', 'platform', 'kpi'];

function app(fetch = async () => { throw new TypeError('no network'); }) {
  const els = {}, store = {};
  const el = id => ({ id, value: '', checked: true, textContent: '', innerHTML: '', style: {}, dataset: {}, options: [], children: [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [], querySelector: () => el('q'), setAttribute() {}, getAttribute: () => null, removeAttribute() {}, appendChild() {}, removeChild() {}, remove() {}, focus() {}, click() {}, insertAdjacentHTML() {}, closest: () => null });
  const storage = { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const document = { getElementById: id => id === 'status-bar-msg' ? null : (els[id] = els[id] || el(id)), createElement: el, querySelector: s => s.startsWith('meta') ? null : el(s),
    querySelectorAll: s => s.includes('focus-item.active') ? AREAS.map(key => ({ dataset: { key } })) : [], body: el('body'), documentElement: el('html'), addEventListener() {}, activeElement: null };
  const sb = { document, els, store, fetch, localStorage: storage, sessionStorage: storage, console: { ...console, error() {} }, TextEncoder, TextDecoder, Blob, File, URL, crypto: webcrypto, performance, atob, btoa, Uint8Array, ArrayBuffer, AbortController,
    setTimeout: (f, _ms, ...args) => setTimeout(f, 0, ...args), clearTimeout, setInterval() {}, clearInterval() {}, requestAnimationFrame() {}, alert(m) { sb.alerted = m; }, confirm: () => true, location: { href: '' }, addEventListener() {},
    navigator: { userAgent: 'node', clipboard: { writeText: async t => { sb.clip = t; } } }, FileReader: class { readAsText(f) { f.text().then(t => this.onload({ target: { result: t } })); } readAsArrayBuffer(f) { f.arrayBuffer().then(b => this.onload({ target: { result: b } })); } } };
  sb.window = sb.self = sb.globalThis = sb;
  vm.createContext(sb);
  scripts.forEach((s, i) => vm.runInContext(s + (i === scripts.length - 1 ? '\n;window.X = c => eval(c);' : ''), sb));
  sb.review = async files => {
    els['api-key'].value = 'k'.repeat(30);
    sb.F = Object.entries(files).map(([n, t]) => new File([t], n));
    sb.X('files.length=0;F.forEach(f=>files.push(f));rateGate=async()=>{}');
    await sb.X('startReview()');
    return sb.X('reviewData');
  };
  sb.fixed = async (name, text, which = ['auto', 'manual']) => {   // the file after every fix with one of these states was applied
    sb.X("engineMode='rules'");
    const r = (await sb.review({ [name]: text }))[0];
    sb.N = name; sb.C = r._content; sb.R = r.result; sb.W = which;
    const out = sb.X('applyFixesToFile(N, C, buildFixPlan(N, C, R, null).filter(i => W.indexOf(classifyFix(i)) >= 0))');
    return out ? out.content : null;
  };
  return sb;
}
const ai = (review, status = 200) => ({ ok: status === 200, status, text: async () => '', json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ review: { score: 90, summary: 's', findings: [], positives: [], ...review }, optimisation: { optimisation_score: 50, suggestions: [] } }) }] } }] }) });
const live = text => text.split('\n').filter(l => !/^\s*#/.test(l) && l.trim()).join('\n');   // without the preserved originals
const notebook = (cells, metadata = { language_info: { name: 'python' } }) => JSON.stringify({ nbformat: 4, metadata, cells: cells.map(source => ({ cell_type: 'code', source })) });
const PY = 'first = 1\nsecond = 2\nthird = first + second\nfourth = third + 1\nfifth = fourth + 1\n';   // long enough to be sent to the AI
const issues = r => r.result.findings.map(f => f.issue);

test('a notebook cell is read in the notebook language, so its problems are found', async () => {
  const code = 'import requests\ndef load(u):\n    try:\n        x = eval(u)\n    except:\n        x = 1\n    return requests.get(u)';
  const a = app(); a.X("engineMode='rules'");
  const nb = (await a.review({ 'a.ipynb': notebook([code]) }))[0], py = (await a.review({ 'a.py': code }))[0];
  assert.deepEqual([...nb.result.langInfo.langs], ['python']);
  assert.deepEqual(issues(nb), issues(py));
  assert.ok(issues(nb).length > 2);
});
test('cells without a declared language are recognised, and shell cells are left out', () => {
  const a = app();
  a.T = notebook(['SELECT * FROM t', 'val x = 1', 'def f(x=1):\n  return x == 1', 'with lock as l:\n  pass', '%sh\nls', '%sql\nselect 1'], {});
  const li = a.X("extractCodeByLanguage(T, 'a.ipynb')");
  assert.match(li.sql, /SELECT \*[\s\S]*select 1/); assert.match(li.scala, /val x/); assert.match(li.python, /def f[\s\S]*with lock/);
  assert.ok(!/\bls\b/.test(li.python));
});
test('a broken or empty notebook gives an error, not a clean score', async () => {
  const a = app(); a.X("engineMode='rules'");
  for (const text of ['{"worksheets":[]}', '[]', '{"cells":[null]}', notebook(['%sh\nls'])]) {
    const r = (await a.review({ 'a.ipynb': text }))[0];
    assert.equal(r._cov.status, 'error', text);
  }
});
test('the logging import goes above its first use and keeps the program valid', async () => {
  const a = app();
  assert.match(live(await a.fixed('a.py', 'from __future__ import annotations\nprint("a")\n')), /^from __future__ import annotations\nimport logging\nlogging\.basicConfig\(level=logging\.INFO\)\nlogging\.info\("a"\)$/);
  assert.match(live(await a.fixed('b.py', 'total = 2\nprint(total)\nimport logging\n')), /^import logging\n/);          // an import further down is too late
  assert.match(live(await a.fixed('c.py', 'def f():\n    import logging\n    return 1\nprint("hi")\n')), /^import logging\n/);   // one inside a function does not count
});
test('fixes that would break the code are not offered', async () => {
  const a = app();
  assert.match(live(await a.fixed('a.py', 'if debug:\n    display(df)\n')), /^if debug:\n    pass\b/);                    // the block is not left empty
  assert.equal(await a.fixed('b.py', 'display(df); total = run()\n'), null);                                            // the rest of the line is kept
  assert.equal(await a.fixed('c.py', 'spark.sql("""\n VACUUM t\n RETAIN 24 HOURS\n""")\n'), null);                       // inside a string
  assert.doesNotMatch(await a.fixed('d.py', 'import yaml\na = yaml.load(f, yaml.FullLoader)\n') || '', /safe_load/);
  assert.doesNotMatch(await a.fixed('e.py', 'from pyspark.sql.functions import *\ny = df.select(*map(col, names), lower("x"))\n') || '', /functions import (?!\*)/);
  assert.match(await a.fixed('f.scala', 'if (d) {\n  display(df)\n}\n'), /\n  \/\/ display\(df\)/);
});
test('Windows line endings survive Auto-Fix', async () => {
  const out = await app().fixed('a.py', 'total = 1\r\nprint(total)\r\n');
  assert.ok(out && !/[^\r]\n/.test(out));
});
test('a long comment block does not slow the scanner down', () => {
  const a = app(); a.T = '# c\n'.repeat(30000) + 'x = 1';
  const t = Date.now(); a.X("rulesEngineReview(T, 'python', ['quality','security'], factoryStandards('python'))");
  assert.ok(Date.now() - t < 1500);
});
test('Stop: the files not reached are errors in the CSV and the PR summary', async () => {
  const a = app(async () => { a.X('cancelRequested=true'); return ai({}); });
  await a.review({ 'a.py': PY, 'b.py': PY + '# b\n' });
  const csv = await a.X('buildCombinedCsv(reviewData.map((r,i)=>({name:r.name,review:r.result,opt:null})))').blob.text();
  assert.match(csv, /b\.py,,.*ERROR.*stopped/);
  await a.X('copyPrSummary()');
  assert.match(a.clip, /`b\.py` \| \*\*N\/A\*\*.*NOT REVIEWED/);
});
test('the cache tells file types apart and never shares one result between two files', async () => {
  let calls = 0;
  const a = app(async () => { calls++; return ai({}); });
  const two = await a.review({ 'a.py': PY, 'b.py': PY });
  assert.equal(calls, 1); assert.notEqual(two[0].result, two[1].result);
  await a.review({ 'a.sql': PY });
  assert.equal(calls, 2);
});
test('odd AI replies do not stop the review', async () => {
  const a = app(async () => ai({ findings: [null, 'x', { severity: 'HIGH', category: 'q', issue: 'Real one', issue_code: ['first = 1'], policy_ref: 'ZZ' }], positives: null }));
  const r = (await a.review({ 'a.py': PY }))[0];
  assert.equal(r._cov.status, 'full');
  assert.equal(r.result.findings.find(f => f.issue === 'Real one').severity, 'high');
  assert.doesNotThrow(() => a.X('buildMarkdownReport(reviewData.map(r=>({name:r.name,review:r.result,opt:null})))'));
});
test('two reports with the same name both reach the zip', async () => {
  const a = app(async () => ai({}));
  await a.review({ 'etl.py': 'total = 1\n', 'etl.sql': 'SELECT 1\n' });
  a.X("autofixEnabled=()=>false;triggerDownload=b=>{window.blob=b};showDownloadStatus=()=>{};makeTimestamp=()=>'T'");
  await a.X("exportOutputs('pdf')");
  assert.equal(a.alerted, undefined);
  a.Z = new Uint8Array(await a.blob.arrayBuffer());
  assert.deepEqual([...await a.X('JSZip.loadAsync(Z).then(z=>Object.keys(z.files))')].sort(), ['etl_CodeReview_T.pdf', 'etl_CodeReview_T_2.pdf']);
});
test('a file added again replaces the older copy', () => {
  const a = app();
  a.F = ['old', 'new text'].map(t => new File([t], 'a.py'));
  a.X('handleFiles([F[0]]);handleFiles([F[1]])');
  assert.equal(a.X('files.length'), 1); assert.equal(a.X('files[0].size'), 8);
});
test('names from imported standards are escaped on screen', () => {
  assert.equal(app().X("esc('<img src=x onerror=1>')"), '&lt;img src=x onerror=1&gt;');
});
