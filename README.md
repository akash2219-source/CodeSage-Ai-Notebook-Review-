<div align="center">

<img src="assets/logo.svg" width="96" alt="CodeSage AI logo">

# CodeSage AI

**Code review, auto-fix and cost tips for Databricks, Spark and Jupyter notebooks, all inside one HTML file.**

[![Live demo](https://img.shields.io/badge/Live_demo-Open_in_browser-2F3E37?style=for-the-badge)](https://akash2219-source.github.io/CodeSage-Ai-Notebook-Review-/)
[![Version](https://img.shields.io/badge/version-9.0-88563B?style=for-the-badge)](#whats-new-in-v90)
[![Tests](https://img.shields.io/badge/tests-352_passing-3c7a4a?style=for-the-badge)](#tests)

![Single file](https://img.shields.io/badge/single_file-no_install-CECBBF)
![Offline](https://img.shields.io/badge/offline_mode-0_API_calls-CECBBF)
![Languages](https://img.shields.io/badge/Python_·_Scala_·_SQL-CECBBF)
![AI](https://img.shields.io/badge/AI-Google_Gemini-CECBBF)
[![License: MIT](https://img.shields.io/badge/license-MIT-CECBBF)](LICENSE)

<br>

<a href="assets/codesage-html-promo.mp4">
  <img src="assets/html-promo-poster.jpg" width="720" alt="CodeSage AI 35-second promo video">
</a>

**▶ [Watch the 35-second promo](assets/codesage-html-promo.mp4)** (1080p, music, no voiceover)

Also: [60-second demo with voiceover](assets/codesage-ai-promo.mp4) (720p, shows an earlier version of the screens)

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

## Screenshots

One small sample notebook, reviewed in **Rules only** mode. Click an image to enlarge it.

<table>
<tr>
<td width="50%"><a href="assets/screenshots/1-start.jpg"><img src="assets/screenshots/1-start.jpg" alt="Start screen with an empty upload area"></a><br><b>1.</b> Open the file</td>
<td width="50%"><a href="assets/screenshots/2-notebook-added.jpg"><img src="assets/screenshots/2-notebook-added.jpg" alt="One notebook added and the Run Code Review button ready"></a><br><b>2.</b> Add a notebook and turn on Auto-Fix</td>
</tr>
<tr>
<td width="50%"><a href="assets/screenshots/3-first-review.jpg"><img src="assets/screenshots/3-first-review.jpg" alt="Review summary showing a score of 28 and 3 critical findings"></a><br><b>3.</b> First review: 28 out of 100, 3 critical</td>
<td width="50%"><a href="assets/screenshots/4-suggested-fixes.jpg"><img src="assets/screenshots/4-suggested-fixes.jpg" alt="Auto-Fix list with five fixes and the report download buttons"></a><br><b>4.</b> Five suggested fixes, each with a confidence score</td>
</tr>
<tr>
<td width="50%"><a href="assets/screenshots/5-diff.jpg"><img src="assets/screenshots/5-diff.jpg" alt="Diff changing verify=False to verify=True"></a><br><b>5.</b> See the change before you apply it</td>
<td width="50%"><a href="assets/screenshots/6-after-fixes.jpg"><img src="assets/screenshots/6-after-fixes.jpg" alt="Review summary showing a score of 69 and 1 critical finding"></a><br><b>6.</b> Review again: 69 out of 100, 1 critical</td>
</tr>
</table>

## Features

| | |
| :--- | :--- |
| 🔍 **219 review standards** | Python (77), Scala (75) and SQL (67), each with a permanent ID like `PY-SEC-001` and at least one detector. |
| 🧠 **Two engines** | Offline rules engine (0 API calls) or Gemini AI plus the rules scanner. |
| 🛠️ **Auto-Fix agent** | Scores each fix 0–100. **Auto** at 85+, **Manual** at 60–84, report-only below 60. |
| ✅ **Self-checked fixes** | Each fix is applied to a copy and rescanned. It is offered only if the problem goes away and nothing new appears. |
| 🧾 **Diff drawer** | Before (red) and after (green) view for every finding, with one-click copy. |
| 🔁 **Changes since last review** | A re-run lists each finding as resolved, still open or new, matched by stable IDs (`F-1A2B3C`). |
| 💡 **Hints panel** | Low-confidence checks go to a collapsed panel and never lower your score. |
| 📤 **Exports** | Branded PDF, combined CSV, GitHub Markdown, PR review summary and fixed notebooks. |
| ✏️ **Standards editor** | Edit, add or change the severity of rules. Export them as PDF or JSON. |
| 📊 **KPI review** | Lists the KPIs a notebook calculates and flags likely mistakes, such as double counting after a join or averaged percentages. |
| 📖 **KPI dictionary** | Add your official KPI definitions. Reviews then flag notebooks that calculate them differently. |

## How it works

```mermaid
flowchart LR
    A["Upload<br>.ipynb .py .sql .scala .zip"] --> B["Notebook parser"]
    B --> C["Rules engine<br>219 standards, offline"]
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
# [CODESAGE-FIX v9.0 | PY-QLT-003 | severity: low | confidence: 99]
# [ORIGINAL — preserved]
# from pyspark.sql.functions import *
# [/CODESAGE-FIX]
from pyspark.sql.functions import col
```

## What's new in v9.0

- Everything, including the old CLI runner, is merged into one HTML file.
- Switch between the offline rules engine and Gemini AI.
- Diff drawer, one-click copy and severity filters (`All`, `Auto`, `Manual`, `Critical`, `High`, `Medium`).
- New exports: Markdown report and PR review summary.
- Fix self-check, hints panel and "changes since last review".

**Update, 27 December 2026**

- New KPI review and KPI dictionary, with 24 more standards.
- Python notebook cells are no longer read as Scala or SQL, so their problems are not missed.
- Safer Auto-Fix: fixes are not written inside strings, and `import logging` goes in a valid place.
- A broken or empty notebook gives an error instead of a clean score. Files skipped after **Stop** are marked as not reviewed.
- Better keyboard use, contrast and phone layout.

## Privacy

- **Rules engine mode:** your code stays in the browser. Parsing, scanning, diffing and fixing all happen in memory.
- **Gemini mode:** code, and any KPI definitions it uses, are sent straight to Google's Gemini API over HTTPS. Your key is saved only in this browser's `localStorage`, never sent to any other server.
- No cookies, analytics or trackers.

## Limits

- Up to 12,000 lines per notebook.
- The rules engine reviews about 15,000 lines per second.
- The AI path follows the Gemini free-tier rate: about 6 seconds per chunk of up to 2,000 lines.

## Tests

```bash
node --test tests/*.test.mjs
```

Checks every detector against one snippet it must flag and one it must leave alone, plus the KPI review and full reviews, exports and Auto-Fix in the whole page (352 tests).

## Project layout

```
index.html                     The whole app
tests/                         Rules-engine, KPI and whole-app tests
assets/                        Logo, videos, posters and screenshots
LICENSE                        MIT license
```

## License

[MIT](LICENSE) © 2026 Akash

The 35-second promo uses music from "Happy Beats / Business Moves" Vol. 1 by Sascha Ende ([ende.app](https://ende.app)), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and shortened for the video. Sound effects by [Kenney](https://kenney.nl). The MIT license does not cover the music.

---

<div align="center">
<sub>CodeSage AI v9.0 · Databricks & Spark code review in your browser</sub>
</div>
