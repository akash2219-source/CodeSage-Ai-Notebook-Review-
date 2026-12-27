// Run: node --test source/tests
// Loads the rules engine straight out of index.html (no build step) and checks every detector with a
// snippet that must be reported and one that must stay quiet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const L = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8').split('\n');
const a = L.findIndex(l => l.startsWith('const DEFAULT_STANDARDS'));
const b = L.findIndex(l => l.includes('RULES ENGINE END'));
const sb = { localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} }, console, setStatus() {}, langLabel: x => x };
vm.createContext(sb);
vm.runInContext(L.slice(a, b + 1).join('\n') + '\n;this.API={factoryStandards,RULE_CHECKS,rulesEngineReview,LANG_ID_PREFIX,reFixPrint,reSplitArgs};', sb);
const API = sb.API;
const AREAS = ['quality', 'perf', 'security', 'reliability', 'platform', 'kpi'];
const review = (code, lang) => API.rulesEngineReview(code, lang, AREAS, API.factoryStandards(lang));
const ids = (code, lang) => { const r = review(code, lang); return new Set(r.findings.concat(r.hints).map(f => f.policy_ref)); };   // findings and hints: both mean the detector fired

// [language, rule id, code that must raise it, code that must not]
const CASES = [
  ['python', 'PY-QLT-002', 'def getData(x):\n    return x', 'def get_data(x):\n    return x'],
  ['python', 'PY-QLT-003', 'import os\nprint(1)', 'import os\nprint(os.getcwd())'],
  ['python', 'PY-QLT-005', 'df = df.filter(F.col("a") > 10000)', 'MAX_ROWS = 10000\ndf = df.filter(F.col("a") > MAX_ROWS)'],
  ['python', 'PY-QLT-006', 'def load(path):\n    return path', 'def load(path: str) -> str:\n    return path'],
  ['python', 'PY-QLT-008', '# df = spark.read.table("t")\nx = 1', '# Reads the orders table\nx = 1'],
  ['python', 'PY-QLT-010', 'def big(x):\n' + '    y = x\n'.repeat(45) + '    return y', 'def small(x):\n    return x'],
  ['python', 'PY-QLT-011', 'a = 1\n' + ['alpha_step_one(x)', 'alpha_step_two(x)', 'alpha_step_three(x)', 'alpha_step_four(x)'].join('\n') + '\nb = 2\n' + ['alpha_step_one(x)', 'alpha_step_two(x)', 'alpha_step_three(x)', 'alpha_step_four(x)'].join('\n'), 'alpha_step_one(x)\nalpha_step_two(x)'],
  ['python', 'PY-QLT-012', 'q = spark.table("a.b.c")', 'orders = spark.table("a.b.c")'],
  ['python', 'PY-QLT-019', 'from datetime import datetime\nday = datetime.now()', 'day = run_date'],
  ['python', 'PY-QLT-020', 'df = spark.createDataFrame([(1, "a")], ["id", "v"])', 'df = spark.table("a.b.c")'],
  ['python', 'PY-SEC-001', 'dbutils.widgets.text("api_token", "abcd1234efgh")', 'dbutils.widgets.text("env", "dev")'],
  ['python', 'PY-SEC-002', 'key = os.environ["API_TOKEN"]', 'key = dbutils.secrets.get("kv", "api")'],
  ['python', 'PY-SEC-003', 'print(password)', 'print("done")'],
  ['python', 'PY-SEC-007', 'spark.sql("GRANT SELECT ON TABLE a.b.c TO `account users`")', 'spark.sql("GRANT SELECT ON TABLE a.b.c TO `analysts`")'],
  ['python', 'PY-SEC-010', 'spark.sql("DELETE FROM a.b.c WHERE id = 1")', 'spark.sql("DELETE FROM a.b.c WHERE id = 1")\nspark.sql("VACUUM a.b.c RETAIN 168 HOURS")'],
  ['python', 'PY-SEC-011', 'df.write.save("/Workspace/Users/me@x.com/out/")', 'df.write.save("/Volumes/main/s/v/out/")'],
  ['python', 'PY-SEC-012', 'df.select("email", "id").show()', 'df.select(F.sha2(F.col("email"), 256)).show()'],
  ['python', 'PY-PERF-002', 'out = a.join(b, "id").filter(F.col("x") > 1)', 'out = a.filter(F.col("x") > 1).join(b, "id")'],
  ['python', 'PY-REL-004', 'df.write.saveAsTable("a.b.c")', 'n = df.count()\ndf.write.saveAsTable("a.b.c")'],
  ['python', 'PY-REL-005', 'try:\n    run()\nexcept Exception:\n    dbutils.notebook.exit("failed")', 'try:\n    run()\nexcept Exception:\n    raise'],
  ['python', 'PY-REL-006', 'try:\n    run()\nexcept ValueError as e:\n    raise RuntimeError("bad")', 'try:\n    run()\nexcept ValueError as e:\n    raise RuntimeError("bad") from e'],
  ['python', 'PY-REL-010', 'df.write.saveAsTable("a.b.c")', 'df = df.withColumn("load_ts", F.current_timestamp())\ndf.write.saveAsTable("a.b.c")'],
  ['python', 'PY-PLT-005', 'spark.sql("DELETE FROM a.b.c WHERE id = 1")\ndf.write.mode("append").saveAsTable("a.b.c")', 'spark.sql("MERGE INTO a.b.c USING s ON a.id = s.id WHEN MATCHED THEN UPDATE SET *")'],
  ['python', 'PY-PLT-007', 'df = spark.read.load("abfss://c@acct.dfs.core.windows.net/p")', 'df = spark.read.load("/Volumes/main/s/v/p")'],
  ['python', 'PY-PLT-011', 'df = spark.table("prod.sales.orders")', 'df = spark.table(f"{catalog}.sales.orders")'],
  ['python', 'PY-PLT-013', 'df.write.option("overwriteSchema", "true").saveAsTable("a.b.c")', 'df.write.option("mergeSchema", "true").saveAsTable("a.b.c")'],
  ['python', 'PY-PLT-015', 'df.write.saveAsTable("a.b.c")', 'df.dropDuplicates(["id"]).write.saveAsTable("a.b.c")'],
  ['python', 'PY-PLT-018', 'spark.sql("CREATE TABLE a.b.c (id INT)")', 'spark.sql("CREATE TABLE a.b.c (id INT NOT NULL) TBLPROPERTIES (delta.x = 1)")'],
  ['python', 'PY-PLT-019', 'spark.readStream.format("cloudFiles").option("cloudFiles.schemaLocation", "/x").load("/y")', 'spark.readStream.format("cloudFiles").option("cloudFiles.schemaLocation", "/x").option("cloudFiles.maxFilesPerTrigger", 100).load("/y")'],
  ['scala', 'SC-QLT-001', 'val some_col = 1', 'val someCol = 1'],
  ['scala', 'SC-QLT-003', 'implicit def toX(a: Int): X = new X', 'def toX(a: Int): X = new X'],
  ['scala', 'SC-QLT-004', 'val r = pairs.map(t => t._3)', 'val r = pairs.map(t => t._1)'],
  ['scala', 'SC-QLT-006', 'def load(p: String) = p', 'def load(p: String): String = p'],
  ['scala', 'SC-QLT-007', 'val v = opt.get', 'val v = opt.getOrElse(1)'],
  ['scala', 'SC-QLT-008', 'if (a) {\n x\n} else if (b) {\n y\n} else if (c) {\n z\n} else if (d) {\n w\n}', 'if (a) {\n x\n} else {\n y\n}'],
  ['scala', 'SC-QLT-011', 'def big(x: Int): Int = {\n' + '  val y = x\n'.repeat(45) + '  y\n}', 'def small(x: Int): Int = {\n  x\n}'],
  ['scala', 'SC-QLT-013', 'val q = 1', 'val orders = 1'],
  ['scala', 'SC-QLT-015', '// val df = spark.read.table("t")\nval a = 1', '// reads the orders table\nval a = 1'],
  ['scala', 'SC-QLT-017', 'import org.apache.spark.sql.SaveMode\nval a = 1', 'import org.apache.spark.sql.SaveMode\ndf.write.mode(SaveMode.Append)'],
  ['scala', 'SC-QLT-020', 'val d = LocalDate.now()', 'val d = runDate'],
  ['scala', 'SC-SEC-002', 'val k = System.getenv("API_TOKEN")', 'val k = dbutils.secrets.get("kv", "api")'],
  ['scala', 'SC-SEC-003', 'println(password)', 'println("done")'],
  ['scala', 'SC-REL-001', 'throw new IllegalStateException("x")', 'Try(run())'],
  ['scala', 'SC-REL-003', 'val s = scala.io.Source.fromURL("https://x.com/a")', 'val c = u.openConnection(); c.setConnectTimeout(5000)'],
  ['scala', 'SC-REL-007', 'throw new RuntimeException()', 'throw new RuntimeException("load of orders failed")'],
  ['scala', 'SC-PERF-004', 'val o = a.join(b, "id").filter($"x" > 1)', 'val o = a.filter($"x" > 1).join(b, "id")'],
  ['scala', 'SC-PLT-017', 'spark.readStream.format("cloudFiles").option("cloudFiles.schemaLocation", "/x").load("/y")', 'spark.readStream.format("cloudFiles").option("cloudFiles.schemaLocation", "/x").option("cloudFiles.maxFilesPerTrigger", 100).load("/y")'],
  ['sql', 'SQL-QLT-001', 'select id from t', 'SELECT id FROM t'],
  ['sql', 'SQL-QLT-009', 'SELECT * FROM (SELECT * FROM (SELECT id FROM t) a) b', 'WITH a AS (SELECT id FROM t) SELECT id FROM a'],
  ['sql', 'SQL-QLT-012', 'SELECT id FROM t WHERE amount > 5000', 'SELECT id FROM t WHERE amount > :limit'],
  ['sql', 'SQL-QLT-013', '-- SELECT id FROM old_t\nSELECT id FROM t', '-- the latest rows only\nSELECT id FROM t'],
  ['sql', 'SQL-QLT-017', 'USE CATALOG main;\nSELECT id FROM s.t', 'SELECT id FROM main.s.t'],
  ['sql', 'SQL-QLT-018', 'SELECT id FROM main.s.t WHERE d = CURRENT_DATE()', 'SELECT id FROM main.s.t WHERE d = :run_date'],
  ['sql', 'SQL-PERF-003', 'SELECT id FROM main.s.t WHERE YEAR(d) = 2024', 'SELECT id FROM main.s.t WHERE d >= :a AND d < :b'],
  ['sql', 'SQL-SEC-003', 'GRANT SELECT ON TABLE main.s.t TO `account users`;', 'GRANT SELECT ON TABLE main.s.t TO `finance_analysts`;'],
  ['sql', 'SQL-SEC-004', 'SELECT\n  email,\n  id\nFROM main.s.t', 'SELECT\n  sha2(email, 256) AS email_hash,\n  id\nFROM main.s.t'],
  ['sql', 'SQL-SEC-009', 'DELETE FROM main.s.t WHERE id = 1;', 'DELETE FROM main.s.t WHERE id = 1;\nVACUUM main.s.t RETAIN 168 HOURS;'],
  ['sql', 'SQL-REL-001', 'INSERT INTO main.s.t (id) SELECT id FROM main.s.u;', 'MERGE INTO main.s.t USING (SELECT id FROM main.s.u QUALIFY ROW_NUMBER() OVER (PARTITION BY id ORDER BY ts) = 1) s ON t.id = s.id WHEN MATCHED THEN UPDATE SET *;'],
  ['sql', 'SQL-PLT-009', 'CREATE TABLE main.s.t (id INT, v STRING) USING DELTA;', 'CREATE TABLE main.s.t (id INT NOT NULL, v STRING) USING DELTA TBLPROPERTIES (x = 1);'],
  ['sql', 'SQL-REL-005', 'MERGE INTO main.s.t USING main.s.u s ON t.id = s.id WHEN MATCHED THEN UPDATE SET *;', 'MERGE INTO main.s.t USING (SELECT id FROM main.s.u QUALIFY ROW_NUMBER() OVER (PARTITION BY id ORDER BY ts) = 1) s ON t.id = s.id WHEN MATCHED THEN UPDATE SET *;'],
  ['sql', 'SQL-PLT-002', 'INSERT OVERWRITE main.s.t SELECT id FROM main.s.u;', 'INSERT INTO main.s.t REPLACE WHERE d = :d SELECT id FROM main.s.u;'],
  ['sql', 'SQL-PLT-008', 'SELECT id FROM prod.sales.orders', 'SELECT id FROM IDENTIFIER(:catalog || \'.sales.orders\')'],
  ['sql', 'SQL-PLT-012', 'CREATE TABLE main.s.t (id INT NOT NULL) USING DELTA;', 'CREATE TABLE main.s.t (id INT NOT NULL) USING DELTA TBLPROPERTIES (x = 1);'],
];

const BODY40 = Array.from({ length: 45 }, (_, i) => 'step_' + i + ' = compute(orders_' + i + ')').join('\n');
const BODY40S = Array.from({ length: 45 }, (_, i) => 'val step' + i + ' = compute(orders' + i + ')').join('\n');
const BODY40Q = Array.from({ length: 45 }, (_, i) => 'SELECT id' + i + ' FROM main.s.t' + i + ';').join('\n');
const MORE = [
  ['python', 'PY-QLT-009', 'x = 1\ny = 2', '# Purpose: load orders\nx = 1'],
  ['python', 'PY-QLT-013', BODY40, '# why: business rule\n' + BODY40],
  ['python', 'PY-QLT-007', 'def f():\n    global state\n    state = 1', 'def f(state):\n    return state'],
  ['python', 'PY-QLT-015', '%run /Users/me@x.com/helpers', '%run ./helpers'],
  ['python', 'PY-QLT-017', BODY40 + '\n' + BODY40, 'def f():\n    return 1\n' + BODY40 + '\n' + BODY40],
  ['python', 'PY-QLT-018', 'df.write.saveAsTable("a.b.c")', 'assert df.count() > 0\ndf.write.saveAsTable("a.b.c")'],
  ['python', 'PY-SEC-008', 'df.select("email").write.saveAsTable("dev.s.t")', 'df.select(F.sha2("email", 256)).write.saveAsTable("dev.s.t")'],
  ['python', 'PY-SEC-009', 'df.select("ssn")', 'spark.sql("ALTER TABLE a.b.c ALTER COLUMN ssn SET TAGS (x = y)")\ndf.select("ssn")'],
  ['python', 'PY-REL-008', 'df.write.saveAsTable("a.b.c")', 'run_id = 1\ndf.write.saveAsTable("a.b.c")'],
  ['python', 'PY-REL-009', 'df.write.saveAsTable("a.b.c")', 'log_metric(1)\ndf.write.saveAsTable("a.b.c")'],
  ['python', 'PY-PLT-003', 'df.select("ssn")', 'spark.sql("ALTER TABLE t ALTER COLUMN ssn SET MASK m")\ndf.select("ssn")'],
  ['python', 'PY-PLT-012', 'job = {"existing_cluster_id": "0101-abc"}', 'job = {"job_cluster_key": "j"}'],
  ['python', 'PY-PLT-014', 'df = spark.read.table("a.b.c")', 'df = spark.read.schema(s).table("a.b.c")'],
  ['python', 'PY-PLT-017', 'df = spark.readStream.table("a.b.c")', 'df = spark.readStream.table("a.b.c").withWatermark("event_time", "10 minutes")'],
  ['scala', 'SC-QLT-005', 'class A\nclass B', 'class A'],
  ['scala', 'SC-QLT-009', 'def first[T](xs: Seq[T]): T = xs.head', 'def first[Item](xs: Seq[Item]): Item = xs.head'],
  ['scala', 'SC-QLT-010', 'val a = 1', '// Purpose: load orders\nval a = 1'],
  ['scala', 'SC-QLT-014', BODY40S, '// why\n' + BODY40S],
  ['scala', 'SC-QLT-016', '%run /Users/me@x.com/helpers', '%run ./helpers'],
  ['scala', 'SC-QLT-018', BODY40S + '\n' + BODY40S, 'def f(x: Int): Int = x\n' + BODY40S + '\n' + BODY40S],
  ['scala', 'SC-QLT-019', 'df.write.saveAsTable("a.b.c")', 'assert(df.count() > 0)\ndf.write.saveAsTable("a.b.c")'],
  ['scala', 'SC-SEC-007', 'df.select("email").write.saveAsTable("dev.s.t")', 'df.select(sha2($"email", 256)).write.saveAsTable("dev.s.t")'],
  ['scala', 'SC-SEC-008', 'df.select("ssn")', 'spark.sql("ALTER TABLE t ALTER COLUMN ssn SET TAGS (x = y)")\ndf.select("ssn")'],
  ['scala', 'SC-REL-008', 'df.write.saveAsTable("a.b.c")', 'val runId = 1\ndf.write.saveAsTable("a.b.c")'],
  ['scala', 'SC-REL-009', 'df.write.saveAsTable("a.b.c")', 'metrics.log(1)\ndf.write.saveAsTable("a.b.c")'],
  ['scala', 'SC-PLT-003', 'df.select("ssn")', 'spark.sql("ALTER TABLE t ALTER COLUMN ssn SET MASK m")\ndf.select("ssn")'],
  ['scala', 'SC-PLT-011', 'val job = Map("existing_cluster_id" -> "0101-abc")', 'val job = Map("job_cluster_key" -> "j")'],
  ['scala', 'SC-PLT-012', 'val df = spark.read.table("a.b.c")', 'val df = spark.read.schema(s).table("a.b.c")'],
  ['scala', 'SC-PLT-015', 'val df = spark.readStream.table("a.b.c")', 'val df = spark.readStream.table("a.b.c").withWatermark("event_time", "10 minutes")'],
  ['sql', 'SQL-QLT-004', 'WITH cte1 AS (SELECT id FROM main.s.t) SELECT id FROM cte1', 'WITH raw_orders AS (SELECT id FROM main.s.t) SELECT id FROM raw_orders'],
  ['sql', 'SQL-QLT-005', 'SELECT id FROM main.s.t\nSELECT id FROM main.s.u;', 'SELECT id FROM main.s.t;\nSELECT id FROM main.s.u;'],
  ['sql', 'SQL-QLT-007', 'SELECT id FROM main.s.t;', '-- Purpose: orders\nSELECT id FROM main.s.t;'],
  ['sql', 'SQL-QLT-010', BODY40Q, '-- join rule\n' + BODY40Q],
  ['sql', 'SQL-QLT-011', 'SELECT TO_DATE(d) FROM main.s.t', "SELECT TO_DATE(d, 'yyyy-MM-dd') FROM main.s.t"],
  ['sql', 'SQL-QLT-014', '%run /Users/me@x.com/helpers', '%run ./helpers'],
  ['sql', 'SQL-QLT-015', 'SELECT SUM(amount)\nFROM main.s.t', 'SELECT SUM(amount) AS total\nFROM main.s.t'],
  ['sql', 'SQL-QLT-016', 'INSERT INTO main.s.t (id) SELECT id FROM main.s.u;', 'INSERT INTO main.s.t (id) SELECT id FROM main.s.u;\nSELECT COUNT(*) FROM main.s.t;'],
  ['sql', 'SQL-PERF-001', 'SELECT k FROM main.s.t GROUP BY k HAVING k = 5', 'SELECT k FROM main.s.t GROUP BY k HAVING SUM(v) > 5'],
  ['sql', 'SQL-PERF-008', 'SELECT COUNT(DISTINCT user_id) FROM main.s.t', 'SELECT approx_count_distinct(user_id) FROM main.s.t'],
  ['sql', 'SQL-PERF-009', 'SELECT ROW_NUMBER() OVER (PARTITION BY id ORDER BY ts DESC) AS rn FROM main.s.t', 'SELECT ROW_NUMBER() OVER (PARTITION BY id ORDER BY ts DESC, seq DESC) AS rn FROM main.s.t'],
  ['sql', 'SQL-REL-003', 'SELECT CAST(x AS INT) FROM main.s.t', 'SELECT TRY_CAST(x AS INT) FROM main.s.t'],
  ['sql', 'SQL-REL-006', 'INSERT INTO main.s.t (id) SELECT id FROM main.s.u;', 'SELECT assert_true(1 = 1);\nINSERT INTO main.s.t (id) SELECT id FROM main.s.u;'],
  ['sql', 'SQL-REL-008', 'INSERT INTO main.s.t (id) SELECT id FROM main.s.u;', 'INSERT INTO main.s.t (id, run_id) SELECT id, :run_id FROM main.s.u;'],
  ['sql', 'SQL-PLT-001', 'SELECT\n  ssn,\n  id\nFROM main.s.t', 'ALTER TABLE main.s.t ALTER COLUMN ssn SET MASK m;\nSELECT\n  ssn,\n  id\nFROM main.s.t'],
  ['sql', 'SQL-PLT-005', 'CREATE TABLE main.s.t (id INT);', 'CREATE TABLE main.s.t (id INT);\nOPTIMIZE main.s.t;'],
  ['sql', 'SQL-SEC-005', 'SELECT id FROM main.s.gdpr_users;', 'SELECT id FROM main.s.gdpr_users;\nSELECT * FROM system.access.audit;'],
  ['sql', 'SQL-SEC-006', 'CREATE TABLE dev.s.t AS SELECT email FROM main.s.users;', 'CREATE TABLE dev.s.t AS SELECT sha2(email, 256) FROM main.s.users;'],
  ['sql', 'SQL-SEC-008', 'SELECT\n  ssn\nFROM main.s.t', 'ALTER TABLE main.s.t ALTER COLUMN ssn SET TAGS (pii = true);\nSELECT\n  ssn\nFROM main.s.t'],
];

for (const [lang, id, bad, good] of CASES.concat(MORE)) {
  test(id + ' is reported', () => assert.ok(ids(bad, lang).has(id), id + ' not raised for:\n' + bad));
  test(id + ' stays quiet on clean code', () => assert.ok(!ids(good, lang).has(id), id + ' raised for clean code:\n' + good));
}

test('every standard in every language has a detector', () => {
  for (const lang of ['python', 'scala', 'sql']) {
    const pre = API.LANG_ID_PREFIX[lang] + '-', have = new Set(API.RULE_CHECKS.flatMap(c => c.ids).filter(i => i.startsWith(pre)));
    const missing = []; Object.values(API.factoryStandards(lang)).forEach(c => c.rules.forEach(r => { if (!have.has(r.id)) missing.push(r.id); }));
    assert.deepEqual(missing, [], lang);
  }
});

test('every detector id exists in the standards of its language', () => {
  const known = new Set();
  for (const lang of ['python', 'scala', 'sql']) {
    const std = API.factoryStandards(lang);
    Object.values(std).forEach(c => c.rules.forEach(r => known.add(r.id)));
  }
  const bad = API.RULE_CHECKS.flatMap(c => c.ids).filter(x => !known.has(x));
  assert.deepEqual([...new Set(bad)], []);
});

test('rule ids are unique and well formed in every language', () => {
  for (const lang of ['python', 'scala', 'sql']) {
    const seen = new Set();
    Object.values(API.factoryStandards(lang)).forEach(c => c.rules.forEach(r => {
      assert.match(r.id, /^[A-Z]{2,4}-[A-Z]{3,5}-\d{3,}$/);
      assert.ok(r.id.startsWith(API.LANG_ID_PREFIX[lang] + '-'), r.id + ' has the wrong language prefix');
      assert.ok(!seen.has(r.id), 'duplicate ' + r.id); seen.add(r.id);
    }));
  }
});

test('advisory findings (confidence under 50) do not lower the score', () => {
  const r = review('df.write.saveAsTable("a.b.c")', 'python');
  assert.ok(r.findings.every(f => f.confidence < 50), 'expected only advisory hits');
  assert.equal(r.score, 100);
});

test('codesage:ignore still hides a finding', () => {
  assert.ok(!ids('def getData(x):  # codesage:ignore PY-QLT-002 legacy api\n    return x', 'python').has('PY-QLT-002'));
});

test('minified / single-line input and 100k-line input stay fast (no quadratic patterns)', () => {
  for (const lang of ['python', 'scala', 'sql']) {
    for (const code of ['x = "' + 'a'.repeat(300000) + '"', '"\'`'.repeat(100000), Array.from({ length: 100000 }, (_, i) => 'val v' + i + ' = f(' + i + ')').join('\n')]) {
      const t0 = Date.now(); review(code, lang);
      assert.ok(Date.now() - t0 < 5000, lang + ' took ' + (Date.now() - t0) + ' ms');
    }
  }
});

// ── Auto-fix stability: a corrected file must not produce new findings, and every fixable occurrence must be fixed ──
const keyOf = f => f.policy_ref + '|' + f.issue.replace(/\d+/g, '#');
function applyAll(code, lang) {
  const r = review(code, lang), raw = code.split('\n');
  const fixes = r.findings.concat(r.extraFixes).filter(f => f.fixed_code);
  fixes.forEach(f => { raw[f._line] = f.fixed_code; });
  return { before: r, fixed: raw.join('\n'), n: fixes.length, fixes };
}
const SAMPLE_PY = [
  'from pyspark.sql.functions import col, lit',
  'import yaml, requests',
  'cfg = yaml.load(open("c.yml"))',
  'r = requests.get(url, verify=False, timeout=5)',
  'try:',
  '    run()',
  'except:',
  '    log_it()',
  'try:',
  '    run()',
  'except:',
  '    pass',
  'print("step")', 'print("step")', 'print("step")', 'print("step")', 'print("step")',
  'print("a", x)',
  'print("a"); print("b")',
  'print("x", end="")',
  'display(df1)', 'display(df2)', 'display(df3)', 'display(df4)', 'display(df5)',
  'spark.sql("VACUUM t RETAIN 24 HOURS")',
  'df = spark.table("a.b").filter(col("x") > lit(1))',
].join('\n');

test('auto-fix fixes every occurrence, not only the listed ones', () => {
  const a = applyAll(SAMPLE_PY, 'python');
  const after = review(a.fixed, 'python');
  const left = after.findings.concat(after.extraFixes).filter(f => /print\(\) instead|display\(\) in pipeline/.test(f.issue)).map(f => f.issue_code);
  assert.deepEqual([...left].sort(), ['print("a"); print("b")', 'print("x", end="")'].sort());   // only the two calls that cannot be fixed safely stay
});

test('auto-fix creates no new findings on re-review', () => {
  const a = applyAll(SAMPLE_PY, 'python'), after = review(a.fixed, 'python');
  const count = r => r.findings.concat(r.hints).filter(f => f.confidence >= 70).reduce((c, f) => (c[keyOf(f)] = (c[keyOf(f)] || 0) + 1, c), {});
  const b = count(a.before), c = count(after);
  const added = Object.keys(c).filter(k => !(k in b) || c[k] > b[k]);
  assert.deepEqual([...added], []);
});

test('fixed print() calls are valid logging calls and import logging once', () => {
  const a = applyAll(SAMPLE_PY, 'python');
  assert.match(a.fixed, /^import logging\n/);
  assert.equal((a.fixed.match(/^logging\.info\("step"\)$/gm) || []).length, 5);
  assert.equal((a.fixed.match(/^\s*import logging$/gm) || []).length, 1);
  assert.match(a.fixed, /logging\.info\("%s %s", "a", x\)/);
  assert.ok(!/logging\.info\("step", /.test(a.fixed));
});

test('print fixer leaves keyword arguments and multi-statement lines alone', () => {
  assert.equal(API.reFixPrint('print("x", end="")'), null);
  assert.equal(API.reFixPrint('print("a"); print("b")'), null);
  assert.equal(API.reFixPrint('    print(f"n={n}")'), '    logging.info(f"n={n}")');
});

test('a bare except that swallows the error gets no automatic fix', () => {
  const r = review('try:\n    run()\nexcept:\n    pass', 'python');
  assert.ok(r.findings.every(f => !f.fixed_code));
});

test('VACUUM fix keeps the SQL string valid', () => {
  const a = applyAll('spark.sql("VACUUM t RETAIN 24 HOURS")', 'python');
  assert.equal(a.fixed, 'spark.sql("VACUUM t RETAIN 168 HOURS")');
});

test('wildcard import is replaced only with the names the notebook uses, never by a guess', () => {
  const ok = applyAll('from pyspark.sql.functions import *\ndf = df.filter(col("a") > lit(1))', 'python');
  assert.match(ok.fixed, /^from pyspark\.sql\.functions import col, lit$/m);
  const unsafe = review('from pyspark.sql.functions import *\ndf = df.select(sum("a"), mystery("b"))', 'python');
  assert.ok(unsafe.findings.filter(f => /Wildcard/.test(f.issue)).every(f => !f.fixed_code));
});

test('a fix that would create a new finding is rejected by the self-check and reported', () => {
  // a detector whose fix keeps the problem: add it temporarily and confirm it is dropped
  API.RULE_CHECKS.push({ ids: ['PY-QLT-012'], conf: 90, issue: 'Probe', rec: 'x', re: /^probe_var\s*=/, fix: l => l });
  try {
    const r = review('probe_var = 1', 'python');
    assert.ok(r.findings.every(f => f.issue !== 'Probe' || !f.fixed_code));
    assert.ok(r.engine.fixesRejected.some(x => x.issue === 'Probe'));
  } finally { API.RULE_CHECKS.pop(); }
});

test('duplicated identical lines each carry their own occurrence number', () => {
  const r = review(['print("same")', 'print("same")', 'print("same")', 'print("same")', 'print("same")'].join('\n'), 'python');
  const all = r.findings.concat(r.extraFixes).filter(f => /print\(\)/.test(f.issue));
  assert.deepEqual([...all.map(f => f._occ)].sort(), [0, 1, 2, 3, 4]);
});

// ── Hints ──
test('low-confidence heuristics are reported as hints, not findings, and never lower the score', () => {
  const r = review('orders = 1\ncustomers = 2\ndf.write.saveAsTable("a.b.c")', 'python');
  assert.ok(r.hints.length > 0);
  assert.ok(r.findings.every(f => f.confidence >= 50));
  assert.ok(r.hints.every(f => f.confidence < 60));
  assert.equal(r.score, 100);
});

test('a critical rule at moderate confidence stays a finding', () => {
  const r = review('q = f"SELECT * FROM {t} WHERE id = {i}"', 'python');
  assert.ok(r.findings.some(f => f.policy_ref === 'PY-SEC-004'));
});

// ── AI-mode: the AI's own fixes are rescanned before they are offered ──
const hy0 = L.findIndex(l => l.includes('HYBRID (Rules + AI)')), hy1 = L.findIndex(l => l.startsWith('// Text block for one chunk'));
const sn0 = L.findIndex(l => l.startsWith('function _normLine')), sn1 = L.findIndex((l, i) => i > sn0 && l.startsWith('function locateSnippet')) ;
let snEnd = sn1; while (!L[snEnd].startsWith('}')) snEnd++;
vm.runInContext(L.slice(sn0, snEnd + 1).join('\n') + '\n' + L.slice(hy0, hy1).join('\n') + '\n;this.H={reHybrid};', sb);
const hybrid = (code, aiFindings) => {
  const eng = review(code, 'python');
  return sb.H.reHybrid({ score: 80, summary: 's', findings: aiFindings }, eng, code, API.factoryStandards('python'), 'python');
};
test('AI fix that would introduce a hardcoded credential is withheld, the finding stays', () => {
  const code = 'x = load()\ny = compute(x)';
  const r = hybrid(code, [{ severity: 'low', issue: 'Rename', policy_ref: 'PY-QLT-002', issue_code: 'x = load()', fixed_code: 'api_token = "abcd1234efgh"', confidence: 90 }]);
  const f = r.findings.find(g => g._source === 'ai');
  assert.ok(f, 'finding kept');
  assert.equal(f.fixed_code, '');
  assert.match(f._fixRejected, /credential/i);
  assert.equal(r.engine.verify.fixes.rejected, 1);
});
test('a safe AI fix is kept untouched', () => {
  const code = 'x = load()\ny = compute(x)';
  const r = hybrid(code, [{ severity: 'low', issue: 'Rename', policy_ref: 'PY-QLT-002', issue_code: 'x = load()', fixed_code: 'orders = load()', confidence: 90 }]);
  const f = r.findings.find(g => g._source === 'ai');
  assert.equal(f.fixed_code, 'orders = load()');
  assert.equal(r.engine.verify.fixes.rejected, 0);
});
test('one bad AI fix does not take good ones down with it', () => {
  const code = 'x = load()\ny = compute(x)\nz = save(y)';
  const r = hybrid(code, [
    { severity: 'low', issue: 'A', policy_ref: 'PY-QLT-002', issue_code: 'x = load()', fixed_code: 'orders = load()', confidence: 90 },
    { severity: 'low', issue: 'B', policy_ref: 'PY-QLT-002', issue_code: 'z = save(y)', fixed_code: 'api_token = "abcd1234efgh"', confidence: 90 }]);
  const by = n => r.findings.find(g => g.issue === n);
  assert.equal(by('A').fixed_code, 'orders = load()');
  assert.equal(by('B').fixed_code, '');
});

// ── Delta view: resolved / still open / new between two reviews of the same notebook ──
const d0 = L.findIndex(l => l.startsWith('function csBaseName')), d1 = L.findIndex(l => l.startsWith('function renderDeltaPanel'));
const store = {};
const sb2 = { signedOut: false, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, esc: s => String(s), Date, JSON, Object };
vm.createContext(sb2);
vm.runInContext(L.slice(d0, d1).join('\n') + '\n;this.D={computeDelta,csBaseName};', sb2);
const rv = (name, ids) => [{ name, result: { findings: ids.map(id => ({ finding_id: id, severity: 'high', policy_ref: 'PY-X', issue: id })) } }];
test('delta: first review has nothing to compare, the next one reports resolved / still open / new', () => {
  assert.equal(sb2.D.computeDelta(rv('etl.py', ['F-1', 'F-2', 'F-3'])).length, 0);
  const d = sb2.D.computeDelta(rv('etl_CodeSageFixed_20261111-1010.py', ['F-3', 'F-4']));   // corrected copy matches the original
  assert.equal(d.length, 1);
  assert.deepEqual(d[0].resolved.map(x => x.id).sort(), ['F-1', 'F-2']);
  assert.deepEqual(d[0].fresh.map(x => x.id), ['F-4']);
  assert.equal(d[0].still, 1);
});
test('delta: unrelated notebooks are not compared and bad storage does not throw', () => {
  assert.equal(sb2.D.computeDelta(rv('other.py', ['F-9'])).length, 0);
  store.cs_prev_runs = '{not json';
  assert.doesNotThrow(() => sb2.D.computeDelta(rv('etl.py', ['F-1'])));
});
test('delta: a finding whose id changed because its line was edited is still open, not resolved + new', () => {
  const mk = (name, items) => [{ name, result: { findings: items.map(([id, issue]) => ({ finding_id: id, severity: 'medium', policy_ref: 'PY-REL-003', issue })) } }];
  sb2.D.computeDelta(mk('t.py', [['F-A', 'HTTP call without a timeout'], ['F-B', 'print() instead of logging']]));
  const d = sb2.D.computeDelta(mk('t_CodeSageFixed_1.py', [['F-C', 'HTTP call without a timeout']]));
  assert.deepEqual(d[0].resolved.map(x => x.id), ['F-B']);
  assert.equal(d[0].fresh.length, 0);
  assert.equal(d[0].still, 1);
});
test('lines of code exclude the "# Cell N [LANG]" headers the app inserts', () => {
  const code = '# Cell 1 [PYTHON]\nx = 1\ny = 2\n\n# Cell 2 [PYTHON]\nprint(x + y)';
  assert.equal(review(code, 'python').lineCount, 4);   // 3 code lines + 1 blank separator, no headers
});
