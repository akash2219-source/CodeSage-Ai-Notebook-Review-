<div align="center">

<img src="assets/logo.svg" width="96" alt="CodeSage AI logo">

# CodeSage AI

**Code review, auto-fix and cost tips for Databricks, Spark and Jupyter notebooks, all inside one HTML file.**

[![Live demo](https://img.shields.io/badge/Live_demo-Open_in_browser-2F3E37?style=for-the-badge)](https://akash2219-source.github.io/CodeSage-Ai-Notebook-Review-/)
[![Version](https://img.shields.io/badge/version-9.0-88563B?style=for-the-badge)](#whats-new-in-v90)
[![Tests](https://img.shields.io/badge/tests-246_passing-3c7a4a?style=for-the-badge)](#tests)

![Single file](https://img.shields.io/badge/single_file-no_install-CECBBF)
![Offline](https://img.shields.io/badge/offline_mode-0_API_calls-CECBBF)
![Languages](https://img.shields.io/badge/Python_·_Scala_·_SQL-CECBBF)
![AI](https://img.shields.io/badge/AI-Google_Gemini-CECBBF)
[![License: MIT](https://img.shields.io/badge/license-MIT-CECBBF)](LICENSE)

<br>

<a href="assets/codesage-ai-promo.mp4">
  <img src="assets/promo-poster.jpg" width="720" alt="CodeSage AI 60-second demo video">
</a>

**▶ [Watch the 60-second demo](assets/codesage-ai-promo.mp4)** (720p, with voiceover)

</div>

---

## Why CodeSage AI

A 10-line notebook can hide a hardcoded password, disabled TLS checks and an unsafe `yaml.load`. CodeSage AI finds those problems, explains them, fixes the safe ones for you and gives you a report to share.

- **No install.** One HTML file. No Python, no Node, no server. Open it in Chrome, Edge, Brave or Firefox.
- **Private by default.** The offline rules engine never sends your code anywhere.
- **Deeper when you want it.** Add a Google Gemini API key for architecture review and DBU cost estimates.

## Quick start

1. Open the **[live demo](https://akash2219-source.github.io/CodeSage-Ai-Notebook-Review-/)**, or download [`index.html`](index.html) and double-click it.
2. Pick an engine in **Settings**:
   - **Rules only (no AI):** instant, free, offline. No key needed.
   - **Rules + Gemini AI:** paste a [Google AI Studio key](https://aistudio.google.com/) and click **Save Key**.
3. Drop in `.ipynb`, `.py`, `.sql`, `.scala` or `.zip` files.
4. Click **Run Code Review**.
5. Read the findings, open a **Diff ▾** to see the fix, then download fixed notebooks or a report.

## Features

| | |
| :--- | :--- |
| 🔍 **195 review standards** | Python (69), Scala (67) and SQL (59), each with a permanent ID like `PY-SEC-001` and at least one detector. |
| 🧠 **Two engines** | Offline rules engine (0 API calls) or Gemini AI plus the rules scanner. |
| 🛠️ **Auto-Fix agent** | Scores each fix 0–100. **Auto** at 85+, **Manual** at 60–84, report-only below 60. |
| ✅ **Self-checked fixes** | Each fix is applied to a copy and rescanned. It is offered only if the problem goes away and nothing new appears. |
| 🧾 **Diff drawer** | Before (red) and after (green) view for every finding, with one-click copy. |
| 🔁 **Changes since last review** | A re-run lists each finding as resolved, still open or new, matched by stable IDs (`F-1A2B3C`). |
| 💡 **Hints panel** | Low-confidence checks go to a collapsed panel and never lower your score. |
| 📤 **Exports** | Branded PDF, combined CSV, GitHub Markdown, PR review summary and fixed notebooks. |
| ✏️ **Standards editor** | Edit, add or change the severity of rules. Export them as PDF or JSON. |
| 🌗 **Dark mode** | Light and dark themes. |

## How it works

```mermaid
flowchart LR
    A["Upload<br>.ipynb .py .sql .scala .zip"] --> B["Notebook parser"]
    B --> C["Rules engine<br>195 standards, offline"]
    B --> D["Gemini AI<br>optional"]
    C --> E["Auto-Fix agent<br>score, fix, rescan"]
    D --> E
    E --> F["Findings + diffs"]
    E --> G["Exports<br>PDF · CSV · MD · PR summary · fixed notebooks"]
```

The rules scanner runs first. The AI skips only the standards the scanner checks reliably (confidence 85+) and reviews the rest. AI results are cached per file and settings, so an unchanged re-run costs 0 API calls.

## Built-in safe fixes

| Rule | Problem | Fix |
| :--- | :--- | :--- |
| `PY-QLT-003` | `from pyspark.sql.functions import *` | Explicit imports, only when every name can be resolved |
| `PY-SEC-005` | `yaml.load(...)` without a safe loader | `yaml.safe_load(...)` |
| `PY-SEC-006` / `SC-SEC-005` | `verify=False` | `verify=True` |
| `PY-PLT-006` | `display(df)` in a pipeline | Commented out, original kept |
| `PY-REL-002` | `print(...)` used for logging | `logging.info(...)`, adds `import logging` once |
| `PY-REL-001` | Bare `except:` | `except Exception:` (skipped when the next line is `pass`) |
| `PY-PLT-013` | `reduce(DataFrame.unionAll, ...)` | `unionByName(..., allowMissingColumns=True)` |
| `PY-PLT-009` / `SC-PLT-008` / `SQL-PLT-006` | `VACUUM ... RETAIN` under 168 hours | `RETAIN 168 HOURS` |

Every other finding comes with a recommendation only. Your original code is always kept as a comment:

```python
# [CODESAGE-FIX: PY-QLT-003: Replace wildcard imports with alias F]
# from pyspark.sql.functions import *
from pyspark.sql import functions as F
# [/CODESAGE-FIX]
```

## What's new in v9.0

- Everything, including the old CLI runner, is merged into one HTML file.
- Switch between the offline rules engine and Gemini AI.
- Diff drawer, one-click copy and severity filters (`All`, `Auto`, `Manual`, `Critical`, `High`, `Medium`).
- New exports: Markdown report and PR review summary.
- Fix self-check, hints panel and "changes since last review".

## Privacy

- **Rules engine mode:** your code stays in the browser. Parsing, scanning, diffing and fixing all happen in memory.
- **Gemini mode:** code is sent straight to Google's Gemini API over HTTPS. Your key is saved only in this browser's `localStorage`, never sent to any other server.
- No cookies, analytics or trackers.

## Limits

- Up to 12,000 lines per notebook.
- The rules engine reviews about 15,000 lines per second.
- The AI path follows the Gemini free-tier rate: about 6 seconds per chunk of up to 2,000 lines.

## Tests

```bash
node --test tests/rules-engine.test.mjs
```

Checks every detector against one snippet it must flag and one it must leave alone (246 tests).

## Project layout

```
index.html                     The whole app
tests/rules-engine.test.mjs    Rules-engine tests
assets/                        Logo, demo video and poster
LICENSE                        MIT license
```

## License

[MIT](LICENSE) © 2026 Akash

---

<div align="center">
<sub>CodeSage AI v9.0 · Databricks & Spark code review in your browser</sub>
</div>
