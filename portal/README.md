# Framework portal

An interactive reading portal for the Conversational AI Design Framework, styled with the xDS design system (see `../DESIGN.md`).
Plain HTML, CSS and JavaScript: no framework, no npm, no build server.

## Files

| File | Purpose |
| --- | --- |
| `build.py` | Inlines the framework markdown into `template.html`, adds cache-busting hashes to local `.js` and `.css` links, and writes `index.html` |
| `template.html` | Page shell (header, sidebar, footer) |
| `styles.css` | All styling. xDS tokens (light and dark) are in the block at the top. |
| `app.js` | Markdown rendering, chapters, routing, role tables, gate checklists, diagrams, search |
| `workspace.js` | Fillable templates: AI Use Case Canvas, evaluation sheet, review questions, projects, export and import |
| `tldr.js` | The TL;DR deck: the framework as a six-act story, one screen per act |
| `motion.js` | Scroll motion: reveals, reading progress and hero parallax (GSAP + ScrollTrigger) |
| `index.html` | Generated output. Don't edit by hand. |
| `og-image.png` | 1200x630 link-preview image named in the `og:image` and `twitter:image` tags. Rendered from `social/og-image.html` (see below). |
| `fonts/` | *Optional.* Put the xDS `VoltaModernDisplay-55Roman/65Medium/75Bold.woff2` files here. Without them, text uses Arial. |
| `vendor/` | Has `gsap.min.js` and `ScrollTrigger.min.js`. *Optional:* add `mermaid.esm.min.mjs` (Mermaid 11) and `mermaid-layout-elk.esm.min.mjs` to draw diagrams without internet access. |

## Update the content

Edit the framework markdown in `../markdowns/`, then rebuild:

```bash
python3 portal/build.py
```

The build picks the newest `Conversational AI Design Framework v*.md` automatically. To use a specific file: `python3 portal/build.py "path/to/file.md"`. Also rebuild after changing any portal file, so the cache-busting hashes update.

Chapters are assigned from the `## ` headings (numbers like `6.` are ignored):

- `Phase N · Name` headings become the phase chapters automatically.
- Other headings are grouped by the `DEF` list at the top of `app.js` (Start here, Lifecycle, Roles, Rules, Templates, Adoption, About).
- Any heading that doesn't match lands in "About this version", so new sections never disappear.
- A `DEF` entry marked `hidden: true` is left out of the navigation but still opens by URL. "About this version" is hidden this way (`#/about`).

Each `### ` template under `## Templates` gets its own page: `#/templates/canvas`, `#/templates/review` and `#/templates/evaluation`.

Markdown features used by the framework: tables (with `:---:` centering), task lists (`- [ ]`, rendered as tickable checklists), blockquotes, `mermaid` code blocks, and `●` `◐` `○` role symbols.

The TL;DR deck reads its lists and tables from the framework markdown, but its story copy and the illustrative chat are written in `tldr.js`. Update them, and `../TLDR.md`, when the framework changes.

## View it

Open `portal/index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8123 --directory portal
```

## Publish

Upload `index.html`, `og-image.png`, `styles.css`, `app.js`, `schemes.js`, `workspace.js`, `tldr.js`, `motion.js` and `vendor/` (plus `fonts/` if you have it) to any static host: Azure Static Web Apps, an Azure Storage static website, SharePoint or a Teams website tab.

To re-render the link-preview image after editing `social/og-image.html` (macOS, run from `portal/`):

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 --virtual-time-budget=3000 --allow-file-access-from-files --screenshot="$PWD/og-image.png" "file://$PWD/social/og-image.html"
```

Social networks cache previews. After publishing, re-scrape the link with LinkedIn Post Inspector or the Facebook Sharing Debugger.

Diagrams are drawn by `schemes.js`, with no external library. If GSAP can't load from `vendor/`, the page works without motion.

## Features

- Chapter cards, a numbered chapter sidebar and a contents list that follows your scrolling
- **TL;DR** deck (`#/tldr`): six acts for a 30-minute talk. Move between them with Next and Back, the act bar, ←/→ or PageUp/PageDown.
- Role tables: each phase shows who leads and what each role hands over
- Exit-gate checklists you can tick; progress is saved in the browser, and finished chapters get a tick in the sidebar
- Fillable templates, saved per named project in the browser (`cadf.projects.v1` in localStorage):
  - **AI Use Case Canvas**: six questions (Problem, Why conversation, What it does, Limits, Success, Data and safety net), each answered in plain text with a worked example, plus three yes/no extra checks. Answers from the older 14-row canvas are kept under "From the previous canvas".
  - **Evaluation sheet** with pass/fail per criterion, critical failures, pass rate against the 90% or 95% threshold, a ship verdict and a capability × case type coverage grid.
  - **Review questions** for design critique, with Yes / No / Unsure and notes.
  - Export as Markdown (copy or download), JSON (backup, re-importable) or CSV (evaluation sheet).
  - Questions, prompts, owners and examples come from the canvas table in the markdown.
- Diagrams drawn natively by `schemes.js` in xDS colours; phase boxes link to their chapters
- Scroll motion that respects the reduced-motion setting
- Light and dark mode (follows the system setting, with a toggle)
- Full-text search (press `/`)
- Responsive, keyboard accessible, print friendly
