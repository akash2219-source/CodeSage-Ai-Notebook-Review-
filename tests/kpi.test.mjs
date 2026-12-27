// Run: node --test source/tests
// KPI understanding + KPI review: extraction, the eight KPI standards, the KPI dictionary and the merge with the AI's view.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const L = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8').split('\n');
const at = s => { const i = L.findIndex(l => l.startsWith(s)); assert.ok(i >= 0, 'not found in the app: ' + s); return i; };
const store = {};
const sb = { localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } }, console, setStatus() {}, langLabel: x => x };
vm.createContext(sb);
const end = L.findIndex(l => l.includes('RULES ENGINE END'));
vm.runInContext(L.slice(at('const DEFAULT_STANDARDS'), end + 1).join('\n') +
  '\n;this.API={factoryStandards,getEditedStandards,saveStandards,rulesEngineReview,normalizeKpiDict,saveKpiDict,getKpiDict,kpiNorm,kpiVerdict,kpiMergeAi};', sb);
const API = sb.API, AREAS = ['quality', 'perf', 'security', 'reliability', 'platform', 'kpi'];
const plain = x => JSON.parse(JSON.stringify(x));
const review = (code, lang, dict) => {
  if (dict) API.saveKpiDict(API.normalizeKpiDict(dict)); else delete store.cs_kpi_dict;
  return plain(API.rulesEngineReview(code, lang, AREAS, API.factoryStandards(lang)));
};
const nums = (code, lang, min = 0, dict) => { const r = review(code, lang, dict); return r.findings.concat(r.hints).filter(f => /-KPI-/.test(f.policy_ref) && f.confidence >= min).map(f => f.policy_ref.slice(-3)); };
const kpi = (r, name) => { const k = r.kpis.find(x => x.name === name); assert.ok(k, name + ' not found in ' + r.kpis.map(x => x.name)); return k; };
const J = 'FROM main.s.orders o JOIN main.s.order_items i ON o.order_id = i.order_id GROUP BY o.region';
const PJ = 'k = (orders.join(items, "order_id")\n  .groupBy("region")\n  .agg(%s))';

// [rule, language, must flag, must stay quiet]
const CASES = [
  ['001', 'sql', `SELECT o.region, SUM(o.order_total) AS revenue ${J}`, `SELECT o.region, SUM(i.line_total) AS revenue ${J}`],
  ['001', 'sql', 'SELECT SUM(c.credit_limit) AS credit FROM orders o JOIN customers c ON o.customer_id = c.customer_id', 'SELECT SUM(o.amount) AS revenue FROM orders o JOIN customers c ON o.customer_id = c.customer_id'],
  ['001', 'sql', 'SELECT SUM(c.credit_limit) AS credit FROM orders o JOIN customers c ON (o.customer_id = c.id)', 'SELECT SUM(o.amount) AS revenue FROM orders o LEFT JOIN dim_customer c ON o.customer_id = c.id'],
  ['001', 'sql', 'SELECT SUM(s.amount) AS sales FROM products p JOIN sales s ON p.product_id = s.product_id JOIN returns r ON p.product_id = r.product_id', 'SELECT SUM(s.amount) AS sales FROM products p JOIN sales s ON p.product_id = s.product_id'],
  ['001', 'sql', 'WITH j AS (SELECT o.order_total, i.qty FROM orders o JOIN order_items i ON o.order_id = i.order_id) SELECT SUM(order_total) AS revenue FROM j', 'WITH t AS (SELECT order_id, SUM(qty) AS qty FROM order_items GROUP BY order_id) SELECT SUM(o.order_total) AS revenue FROM orders o JOIN t ON o.order_id = t.order_id'],
  ['001', 'sql', `SELECT COUNT(o.order_id) AS orders ${J}`, `SELECT COUNT(DISTINCT o.order_id) AS orders ${J}`],
  ['001', 'sql', `SELECT SUM(o.order_total) AS revenue ${J}`, `SELECT SUM(o.fx_rate * i.line_total) AS revenue ${J}`],
  ['001', 'sql', `SELECT SUM(CASE WHEN i.qty > 0 THEN o.order_total END) AS revenue ${J}`, `SELECT SUM(CASE WHEN o.status = 'paid' THEN i.line_total END) AS revenue ${J}`],
  ['001', 'sql', `SELECT SUM(o.order_total) AS revenue ${J}`, 'SELECT SUM(o.order_total) AS revenue FROM orders o LEFT SEMI JOIN order_items i ON o.order_id = i.order_id'],
  ['001', 'python', PJ.replace('%s', 'F.sum("order_total").alias("revenue")'), PJ.replace('%s', 'F.sum("line_total").alias("revenue")')],
  ['001', 'python', 'items = spark.table("main.s.order_items")\ndf = orders.join(items, orders.order_id == items.order_id)\nk = df.groupBy("region").agg(F.sum(orders.amount).alias("revenue"))', 'per_order = items.groupBy("order_id").agg(F.sum("qty").alias("qty"))\nk = orders.join(per_order, "order_id").agg(F.sum("order_total").alias("revenue"))'],
  ['001', 'python', 'k = orders.join(\n    items,\n    "order_id"\n).groupBy("region").agg(F.sum("order_total").alias("revenue"))', 'k = orders.join(customers, "customer_id").groupBy("region").agg(F.sum("order_total").alias("revenue"))'],
  ['001', 'scala', 'val k = orders.join(items, "order_id").groupBy("region").agg(sum("order_total").as("revenue"))', 'val k = orders.join(items, "order_id").groupBy("region").agg(sum("line_total").as("revenue"))'],
  ['002', 'sql', 'SELECT AVG(margin_pct) AS avg_margin FROM t', 'SELECT SUM(margin) / NULLIF(SUM(revenue), 0) AS avg_margin FROM t'],
  ['002', 'sql', 'SELECT AVG(clicks / views) AS ctr FROM t', 'SELECT AVG(exchange_rate) AS avg_fx, AVG(price / 100) AS avg_price FROM t'],
  ['002', 'python', 'k = df.agg(F.avg("conversion_rate").alias("cr"))', 'k = df.agg((F.sum(F.col("rate") * F.col("n")) / F.nullif(F.sum("n"), F.lit(0))).alias("cr"))'],
  ['002', 'scala', 'val k = df.agg(avg($"margin_pct").alias("m"))', 'val k = df.agg(avg($"amount").alias("m"))'],
  ['003', 'sql', 'SELECT COUNT(customer_id) AS active_customers FROM orders', 'SELECT COUNT(customer_id) AS active_customers FROM customers'],
  ['003', 'sql', 'SELECT COUNT(*) AS active_customers FROM orders', 'SELECT COUNT(DISTINCT customer_id) AS active_customers FROM orders'],
  ['003', 'sql', 'SELECT COUNT(CASE WHEN paid THEN user_id END) AS paying_users FROM events', 'SELECT COUNT(*) AS orders, COUNT(order_id) AS order_count FROM orders'],
  ['003', 'python', 'orders = spark.table("s.orders")\nk = orders.agg(F.count("customer_id").alias("customers"))', 'orders = spark.table("s.orders")\nk = orders.agg(F.countDistinct("customer_id").alias("customers"))'],
  ['003', 'scala', 'val k = orders.agg(count("customer_id").as("customers"))', 'val k = orders.agg(countDistinct("customer_id").as("customers"))'],
  ['004', 'sql', 'SELECT SUM(a) / SUM(b) AS aov FROM t', 'SELECT SUM(a) / NULLIF(SUM(b), 0) AS aov, try_divide(SUM(a), SUM(b)) AS x, SUM(a) / COUNT(*) AS y, SUM(a) / 1000 AS z FROM t'],
  ['004', 'python', 'k = df.withColumn("conversion_rate", F.col("orders") / F.col("visits"))', 'k = df.withColumn("conversion_rate", F.when(F.col("visits") > 0, F.col("orders") / F.col("visits")))'],
  ['004', 'scala', 'val k = df.agg((sum("a") / sum("b")).as("aov"))', 'val k = df.agg((sum("a") / lit(100)).as("aov"))'],
  ['005', 'sql', 'SELECT SUM(daily_active_users) AS mau FROM t', 'SELECT SUM(is_active) AS active_flags FROM t'],
  ['005', 'sql', 'SELECT SUM(account_balance) AS balance FROM t', 'SELECT snapshot_date, SUM(account_balance) AS balance FROM t GROUP BY snapshot_date'],
  ['005', 'python', 'k = df.agg(F.sum("unique_visitors").alias("visitors"))', 'k = df.agg(F.sum("visits").alias("visits"))'],
  ['005', 'scala', 'val k = df.agg(sum("unique_visitors").as("visitors"))', 'val k = df.agg(sum("visits").as("visits"))'],
  ['006', 'sql', 'SELECT SUM(gross) AS revenue FROM t; SELECT SUM(net) AS revenue FROM t;', 'WITH a AS (SELECT d, SUM(t.net) AS revenue FROM t GROUP BY d) SELECT SUM(revenue) AS revenue FROM a'],
  ['006', 'python', 'a = df.agg(F.sum("gross").alias("revenue"))\nb = df.agg(F.sum("net").alias("revenue"))', 'a = df.agg(F.sum("net").alias("revenue"))\nb = df.agg(F.sum(F.col("net")).alias("revenue"))'],
  ['006', 'scala', 'val a = df.agg(sum("gross").as("revenue"))\nval b = df.agg(sum("net").as("revenue"))', 'val a = df.agg(sum("net").as("revenue"))\nval b = df.agg(sum($"net").as("revenue"))'],
  ['008', 'sql', 'SELECT SUM(amount) AS revenue FROM t', 'SELECT SUM(amount) AS revenue FROM t WHERE order_date >= :from_date'],
  ['008', 'python', 'k = df.agg(F.sum("amount").alias("revenue"))', 'k = df.groupBy("order_month").agg(F.sum("amount").alias("revenue"))'],
  ['008', 'scala', 'val k = df.agg(sum("amount").as("revenue"))', 'val k = df.filter($"order_date" > x).agg(sum("amount").as("revenue"))'],
];
CASES.forEach(([rule, lang, bad, good], i) => {
  test(`KPI-${rule} ${lang} #${i} is reported`, () => assert.ok(nums(bad, lang).includes(rule), bad));
  test(`KPI-${rule} ${lang} #${i} stays quiet`, () => assert.ok(!nums(good, lang, rule === '001' ? 50 : 0).includes(rule), good));
});

test('the sample that scored 99 and 100 before is now caught', () => {
  const sql = review(`SELECT o.region, SUM(o.order_total) AS total_revenue, AVG(o.margin_pct) AS avg_margin_pct, COUNT(o.customer_id) AS active_customers ${J}`, 'sql');
  assert.equal(API.kpiVerdict(kpi(sql, 'total_revenue')), 'wrong');
  assert.equal(API.kpiVerdict(kpi(sql, 'avg_margin_pct')), 'wrong');
  assert.equal(API.kpiVerdict(kpi(sql, 'active_customers')), 'wrong');
  assert.ok(sql.score <= 80, 'score ' + sql.score);
});

test('understanding: name, formula, sources, level, filters and a plain meaning (SQL, through a CTE)', () => {
  const r = review("WITH paid AS (SELECT * FROM main.sales.orders WHERE status = 'paid')\nSELECT p.region, SUM(p.amount) AS revenue, SUM(p.amount) / NULLIF(COUNT(DISTINCT p.order_id), 0) AS aov FROM paid p WHERE p.order_date >= '2026-01-01' GROUP BY p.region", 'sql');
  assert.deepEqual(r.kpis.map(k => k.name), ['revenue', 'aov']);
  const k = kpi(r, 'revenue');
  assert.equal(k.formula, 'SUM(p.amount)');
  assert.deepEqual(k.sources, ['main.sales.orders']);
  assert.deepEqual(k.grain, ['region']);
  assert.equal(k.filters.length, 2);
  assert.match(k.meaning, /total amount/i);
  assert.match(k.meaning, /per region/i);
  assert.match(kpi(r, 'aov').meaning, /divided by/);
  assert.equal(API.kpiVerdict(k), 'ok');
});

test('understanding: PySpark chain with variables, filter and table names', () => {
  const r = review('orders = spark.read.table("main.s.orders").filter(F.col("status") == "paid")\nk = (\n    orders\n    .groupBy("region", F.col("month"))\n    .agg(\n        F.sum("amount").alias("revenue"),\n        F.countDistinct("customer_id").alias("customers"),\n    )\n)', 'python');
  const k = kpi(r, 'revenue');
  assert.deepEqual(k.sources, ['main.s.orders']);
  assert.deepEqual(k.grain, ['region', 'month']);
  assert.match(k.filters[0], /status/);
  assert.match(k.where, /Line 6/);
  assert.equal(r.kpis.length, 2);
});

test('SQL inside spark.sql() is read, and lines point at the notebook', () => {
  const r = review('x = 1\ndf = spark.sql(f"""\nSELECT region,\n  AVG(margin_pct) AS avg_margin\nFROM {catalog}.s.t\nGROUP BY region\n""")', 'python');
  assert.match(kpi(r, 'avg_margin').where, /Line 4/);
  assert.ok(r.findings.some(f => f.policy_ref === 'PY-KPI-002' && /AVG\(margin_pct\)/.test(f.issue_code)));
});

test('a SQL segment that still has its spark.sql() wrapper is read cleanly', () => {
  for (const [a, b] of [['df = spark.sql(f"""\n', '\n""")'], ['df = spark.sql("""', '""")'], ['df = spark.sql("', '")\ndf.show()'], ["spark.sql('''", "''').write.saveAsTable('x')"]]) {
    const r = review('# Cell 1 [SQL]\n' + a + 'SELECT region, AVG(margin_pct) AS m FROM {cat}.s.t GROUP BY region' + b + '\n\n# Cell 2 [SQL]\nSELECT SUM(b) AS cost FROM t2', 'sql');
    assert.deepEqual(r.kpis.map(k => k.name), ['m', 'cost'], a); assert.deepEqual(r.kpis[0].grain, ['region'], a); assert.match(r.kpis[1].where, /Cell 2, line 1/);
  }
});

test('notebook cells do not run into each other when statements have no semicolon', () => {
  const r = review('# Cell 1 [SQL]\n%sql\nSELECT SUM(a) AS revenue FROM t1\n\n# Cell 2 [SQL]\nSELECT SUM(b) AS cost FROM t2', 'sql');
  assert.deepEqual(r.kpis.map(k => k.sources[0]), ['t1', 't2']);
  assert.match(r.kpis[1].where, /Cell 2/);
});

test('technical counts, scalar columns and subqueries are not KPIs', () => {
  assert.deepEqual(review('SELECT id, COUNT(*) AS cnt FROM t GROUP BY id HAVING COUNT(*) > 1; SELECT a, b / c AS price_usd, MAX(ts) AS last_ts FROM t', 'sql').kpis, []);
  assert.deepEqual(review('df = df.withColumn("price_usd", F.col("price") / F.col("fx"))\nn = df.count()', 'python').kpis, []);
});

test('a correct star schema gives no double-count hint at all', () => {
  assert.ok(!nums('SELECT d.month, SUM(f.net) AS a, SUM(net) AS revenue FROM fact_sales f JOIN dim_date d ON f.date_key = d.date_key JOIN dim_store s ON f.store_id = s.store_id GROUP BY d.month', 'sql').includes('001'));
  assert.ok(!nums('k = sales.join(F.broadcast(stores), "store_id").groupBy("m").agg(F.sum("amount").alias("revenue"))', 'python').includes('001'));
});
test('meanings and levels read like English', () => {
  const m = (c, n, l = 'sql') => kpi(review(c, l), n);
  assert.equal(m("SELECT SUM(CASE WHEN region = 'EU' THEN net_amount ELSE 0 END) AS eu FROM t", 'eu').meaning, 'Total net amount where region = eu.');
  assert.equal(m('SELECT (revenue - prev_revenue) / NULLIF(prev_revenue, 0) AS growth FROM t', 'growth').meaning, '(revenue - prev_revenue) divided by prev revenue.');
  const k = m('k = sales.join(broadcast(stores), "store_id").groupBy(F.date_trunc("month", "d").alias("month"), "seg").agg(F.sum("amount").alias("revenue"))', 'revenue', 'python');
  assert.deepEqual(k.grain, ['month', 'seg']); assert.deepEqual(k.sources, ['sales', 'stores']);
});

// ── Dictionary ──
const DICT = [{ name: 'Active Customers', aka: 'active_cust', formula: 'COUNT(DISTINCT customer_id)', filter: "status = 'active' AND is_test = 0", meaning: 'Customers with a live contract' },
  { name: 'AOV', formula: 'revenue / orders' }, { name: 'revenue', formula: 'SUM(net_amount)' }, { name: 'orders', formula: 'COUNT(DISTINCT order_id)' }];

test('dictionary: a matching KPI is confirmed in SQL and in PySpark, with the official meaning', () => {
  const a = review("SELECT COUNT(DISTINCT c.customer_id) AS active_customers FROM customers c WHERE c.status = 'active' AND c.is_test = 0", 'sql', DICT);
  assert.equal(kpi(a, 'active_customers').dict.status, 'match');
  assert.equal(kpi(a, 'active_customers').dict.meaning, 'Customers with a live contract');
  const b = review('k = customers.filter((F.col("status") == "active") & (F.col("is_test") == 0)).agg(F.countDistinct("customer_id").alias("active_cust"))', 'python', DICT);
  assert.equal(kpi(b, 'active_cust').dict.status, 'match');
  assert.ok(!nums("SELECT COUNT(DISTINCT customer_id) AS active_customers FROM customers WHERE status = 'active' AND is_test = 0", 'sql', 0, DICT).includes('007'));
});
test('dictionary: a different formula and a missing filter are both reported', () => {
  const a = review('SELECT SUM(gross_amount) AS revenue FROM t', 'sql', DICT);
  assert.equal(kpi(a, 'revenue').dict.status, 'formula');
  assert.equal(API.kpiVerdict(kpi(a, 'revenue')), 'wrong');
  const b = review("SELECT COUNT(DISTINCT customer_id) AS active_customers FROM customers WHERE status = 'active'", 'sql', DICT);
  assert.equal(kpi(b, 'active_customers').dict.status, 'filter');
  assert.match(b.findings.find(f => f.policy_ref === 'SQL-KPI-007').issue, /is_test=0/);
  assert.equal(API.kpiVerdict(kpi(b, 'active_customers')), 'check');
});
test('dictionary: rounding, zero guards, x100 and definitions built on other KPIs still match', () => {
  for (const f of ['ROUND(SUM(t.net_amount) / NULLIF(COUNT(DISTINCT t.order_id), 0), 2)', 'try_divide(SUM(net_amount), COUNT(DISTINCT order_id))', '100.0 * SUM(net_amount) / COUNT(DISTINCT order_id)', 'CAST(SUM(net_amount) AS DECIMAL(18,2)) / COUNT(DISTINCT order_id)', 'CASE WHEN COUNT(DISTINCT order_id) > 0 THEN SUM(net_amount) / COUNT(DISTINCT order_id) ELSE 0 END'])
    assert.equal(kpi(review(`SELECT ${f} AS aov FROM t`, 'sql', DICT), 'aov').dict.status, 'match', f);
  const cte = review('WITH a AS (SELECT SUM(net_amount) AS revenue, COUNT(DISTINCT order_id) AS orders FROM t) SELECT revenue / NULLIF(orders, 0) AS aov FROM a', 'sql', DICT);
  assert.equal(kpi(cte, 'aov').dict.status, 'match');
});
test('dictionary: a KPI read from an upstream table under its own name is not called different', () => {
  assert.ok(!nums('SELECT SUM(revenue) AS revenue FROM gold.daily', 'sql', 0, DICT).includes('007'));
});
test('dictionary: bad input gives a readable error, damaged storage falls back to empty', () => {
  assert.throws(() => API.normalizeKpiDict({ a: 1 }), /list/);
  assert.throws(() => API.normalizeKpiDict([{ name: 'x' }]), /formula/);
  assert.throws(() => API.normalizeKpiDict([{ name: 'x', formula: 'a' }, { name: 'X', formula: 'b' }]), /twice/);
  assert.throws(() => API.normalizeKpiDict([{ name: 'x', formula: 'a', aka: 'y' }, { name: 'y', formula: 'b' }]), /twice/);
  store.cs_kpi_dict = '{oops'; assert.deepEqual(plain(API.getKpiDict()), []);
});

// ── Engine integration ──
test('codesage:ignore hides a KPI finding and clears its verdict', () => {
  const r = review('SELECT AVG(margin_pct) AS m -- codesage:ignore SQL-KPI-002 agreed with finance\nFROM t', 'sql');
  assert.ok(!r.findings.some(f => f.policy_ref === 'SQL-KPI-002'));
  assert.equal(API.kpiVerdict(kpi(r, 'm')), 'ok');
});
test('two wrong KPIs on one line are two findings', () => {
  assert.equal(review('SELECT AVG(margin_pct) AS a, AVG(churn_rate) AS b FROM t', 'sql').findings.filter(f => f.policy_ref === 'SQL-KPI-002').length, 2);
});
test('no KPI output when the KPI category is switched off', () => {
  const r = plain(API.rulesEngineReview('SELECT AVG(margin_pct) AS m FROM t', 'sql', ['quality'], API.factoryStandards('sql')));
  assert.deepEqual(r.kpis, []); assert.ok(!r.findings.some(f => /KPI/.test(f.policy_ref)));
});
test('a standards set saved before KPI review existed gets the new category; an emptied one stays empty', () => {
  const old = API.factoryStandards('sql'); delete old.kpi; API.saveStandards('sql', old);
  assert.equal(API.getEditedStandards('sql').kpi.rules.length, 8);
  old.kpi = { icon: 'x', title: 'KPI', rules: [] }; API.saveStandards('sql', old);
  assert.equal(API.getEditedStandards('sql').kpi.rules.length, 0);
  delete store.cs_std_sql;
});

// ── AI merge ──
test('AI view: adds meaning, can raise a doubt, cannot clear a problem, and invented KPIs are dropped', () => {
  const code = 'SELECT AVG(margin_pct) AS avg_margin, SUM(amount) AS revenue, churned AS churn FROM t';
  const k = API.kpiMergeAi(review(code, 'sql').kpis, [
    { name: 'avg_margin', meaning: 'Typical margin', verdict: 'ok' }, { name: 'Revenue', meaning: 'Sales', verdict: 'wrong', issue: 'includes refunds' },
    { name: 'churn', meaning: 'Lost customers', formula: 'churned', verdict: 'check' }, { name: 'ebitda', meaning: 'made up', verdict: 'wrong' }, null], code);
  const by = n => k.find(x => x.name === n);
  assert.equal(API.kpiVerdict(by('avg_margin')), 'wrong');
  assert.equal(by('avg_margin').ai.meaning, 'Typical margin');
  assert.equal(API.kpiVerdict(by('revenue')), 'check');
  assert.equal(API.kpiVerdict(by('churn')), 'check');
  assert.equal(by('ebitda'), undefined);
  assert.doesNotThrow(() => API.kpiMergeAi([], 'nonsense', code));
});

// ── Gemini path and reports (functions outside the rules-engine block) ──
const grab = (from, to) => { const a = at(from), b = L.findIndex((l, i) => i > a && l.startsWith(to)); assert.ok(b > a, to); return L.slice(a, b).join('\n'); };
vm.runInContext('function getStandardsForLang(l) { return getEditedStandards(l); } var includeHints = false; function makeTimestamp() { return "t"; } function Blob(p) { this.text = p.join(""); }\n' +
  [grab('function buildStandardsPromptForLang', '// One call per chunk'), grab('function reVerifyAi(', '// Drop-in for analyseSegment'), grab('function mergeReviewChunks', '/** Merge per-chunk optimise'),
    grab('function _normLine', '// ── '), grab('const CSV_COLUMNS', 'function copyPrSummary')].join('\n') +
  '\n;this.X={buildCombinedPromptForLang,mergeReviewChunks,reHybrid,buildCombinedCsv,buildMarkdownReport};', sb);
const X = sb.X;

test('Gemini prompt: asks for KPIs and sends only the definitions named in the code; silent when KPI review is off', () => {
  store.cs_kpi_dict = JSON.stringify(DICT);
  const p = (code, areas) => X.buildCombinedPromptForLang('sql', 'n', '', code, areas, false, null, null);
  const on = p('SELECT SUM(x) AS active_customers FROM t', AREAS);
  assert.match(on, /"kpis": \[/); assert.match(on, /Active Customers = COUNT\(DISTINCT customer_id\) WHERE status/); assert.ok(!on.includes('AOV ='));
  assert.ok(!/kpis|KPI REVIEW|SQL-KPI/.test(p('SELECT 1 AS active_customers', ['quality'])));
  delete store.cs_kpi_dict;
});
test('Gemini reply: KPIs survive the chunk merge and the hybrid merge', () => {
  const code = 'SELECT AVG(margin_pct) AS avg_margin FROM t', chunks = [{ startLine: 1, endLine: 1, lineCount: 1 }, { startLine: 1, endLine: 1, lineCount: 1 }];
  const ai = X.mergeReviewChunks([{ score: 90, summary: '', findings: [], kpis: [{ name: 'avg_margin', meaning: 'Typical margin', verdict: 'ok' }] }, { score: 90, summary: '', findings: [], kpis: 'oops' }], chunks);
  const h = plain(X.reHybrid(ai, API.rulesEngineReview(code, 'sql', AREAS, API.factoryStandards('sql')), code, API.factoryStandards('sql'), 'sql'));
  assert.equal(h.kpis.length, 1); assert.equal(h.kpis[0].ai.meaning, 'Typical margin'); assert.equal(API.kpiVerdict(h.kpis[0]), 'wrong');
});
test('CSV and Markdown carry one KPI row each; a clean notebook still gets its CLEAN row', () => {
  const e = code => { const r = review(code, 'sql'); return { name: 'n.sql', review: Object.assign(r, { langInfo: { primary: 'sql', langs: ['sql'] } }) }; };
  const bad = e('SELECT AVG(margin_pct) AS avg_margin, SUM(a) || 1 AS odd FROM t');
  const csv = X.buildCombinedCsv([bad]).blob.text.split('\r\n').filter(l => /,KPI,/.test(l));
  assert.equal(csv.length, 2); assert.match(csv[0], /Likely wrong: avg_margin/); assert.match(csv[0], /SQL-KPI-002/);
  const md = X.buildMarkdownReport([bad]).blob.text;
  assert.match(md, /\| 🛑 Likely wrong \| \*\*avg_margin\*\*/); assert.ok(md.includes('SUM(a) \\|\\| 1'));
  const clean = { name: 'c', review: { score: 100, summary: '', findings: [], lineCount: 1, kpis: review("SELECT d, SUM(a) AS x_total FROM t WHERE d > '2026-01-01' GROUP BY d", 'sql').kpis } };
  const rows = X.buildCombinedCsv([clean]).blob.text; assert.match(rows, /,CLEAN,/); assert.match(rows, /,KPI,/);
});

test('odd and very large input: no crash, no slow-down', () => {
  for (const [code, lang] of [['SELECT ((SUM(a) AS x FROM', 'sql'], [')))) SELECT SUM(a) AS x FROM t', 'sql'], ['k = df.agg(F.sum("a"', 'python'], ['df = df.join(df, "id")\ndf = df.agg(F.sum("a").alias("x"))', 'python'], ['WITH a AS (SELECT SUM(x) AS y FROM a) SELECT SUM(y) AS z FROM a', 'sql'], ['SELECT SUM(a) AS x FROM t'.repeat(1), 'sql']])
    assert.doesNotThrow(() => review(code, lang), code);
  for (const [code, lang] of [
    [Array.from({ length: 12000 }, (_, i) => `SELECT region, SUM(amount_${i}) AS kpi_${i} FROM t${i};`).join('\n'), 'sql'],
    [Array.from({ length: 6000 }, (_, i) => `df = df.join(items, "order_id")\nk${i} = df.groupBy("r").agg(F.sum("order_total").alias("kpi_${i}"))`).join('\n'), 'python'],
    ['SELECT ' + '('.repeat(20000), 'sql'], ['SELECT SUM(a) AS x FROM t '.repeat(8000), 'sql']]) {
    const t0 = Date.now(); review(code, lang); assert.ok(Date.now() - t0 < 6000, lang + ' took ' + (Date.now() - t0) + ' ms: ' + code.slice(0, 60));
  }
});
