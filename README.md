# CodeSage AI

A self-contained, single-file HTML tool for reviewing, documenting, and optimizing Azure Databricks notebooks — powered by the Google Gemini API.

No build step, no backend, no install. Open the HTML file in a browser and go.

## Features

- **Code Review** — quality scoring, severity-tagged findings, fix suggestions, and data lineage analysis
- **Optimization** — performance/cost suggestions with estimated DBU savings
- **Documentation** — auto-generated notebook documentation (purpose, business context, data flow, run instructions)
- **Basic & XOPS modes** — XOPS mode applies domain-specific standards for Customer Development (CD), Finance (FIN), and Business Operations (BO)
- **Multi-language** — Python, Scala, and SQL support, including mixed-language notebooks
- **Word exports** — clean, Notion-styled `.docx` reports for every analysis, starting with a File Summary
- **Session summary** — at-a-glance stats across all reviewed notebooks (lines, languages, scores, findings)

## Getting Started

1. Download `CodeSageAI_V6.html`
2. Open it in any modern browser (Chrome, Edge, Firefox)
3. Add your [Google Gemini API key](https://aistudio.google.com/) in the sidebar
4. Upload a notebook and hit **Run**

That's it — everything runs client-side; your code and API key never leave your browser except to call the Gemini API directly.

## Supported Models

Free tier: `gemini-2.5-flash-lite` (default), `gemini-3.5-flash`, `gemini-3.1-flash-lite`
Paid tier: `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-3.1-pro`

## Limits

- Max ~12,000 lines per notebook for review/documentation
- Large files are automatically split into chunks (chunk size scales with notebook length to reduce API calls)

## Tech

Single HTML file. Uses [docx.js](https://www.npmjs.com/package/docx) (bundled) for Word document generation. No frameworks, no dependencies to install.

## License

Add your license here.
