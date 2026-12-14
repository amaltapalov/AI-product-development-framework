# Project context

A quick briefing on this repository for AI agents and new contributors. Read it before you change anything. For user-facing setup, see [README.md](README.md).

## What this project is

The **Conversational AI Design Framework** is a seven-phase method (Discover, Define, Model, Design, Validate, Deliver, Learn) for Product owner, Design, Development and Data Science teams that build conversational and generative AI products. Each phase ends with an exit-gate checklist. In Discover and Define, the team answers the six questions of the **AI Use Case Canvas**. A running example, the *KPI investigation assistant*, goes through every phase.

The repository has two parts:

1. **The framework itself**, written as Markdown. This is the single source of truth for all content.
2. **The portal**, a static web reader for the framework. It's built from the Markdown and styled with the xDS design system.

Author: Amal Tapalov. Current version: **v1.3** (8 December 2026). Last updated: 9 December 2026.

## Repository map

| Path | Role |
| --- | --- |
| `markdowns/Conversational AI Design Framework v1.3.md` | Current framework, and the file the portal is built from. Edit content here. |
| `markdowns/Conversational AI Design Framework v1.2.md`, `v1.1.md` | Previous versions, kept for reference. Don't edit. |
| `TLDR.md` | Short summary of the framework in five sections, for a 30-minute talk. Source text for the TL;DR deck. |
| `DESIGN.md` | xDS design system reference (tokens, type, spacing, components, do/don't) |
| `portal/build.py` | Inlines the newest framework Markdown into `template.html`, adds cache-busting hashes to local `.js` and `.css` links, and writes `index.html` |
| `portal/template.html` | Page shell. Contains the `"__FRAMEWORK_MD__"` placeholder and loads `schemes.js`, `app.js`, `workspace.js`, `tldr.js`, `motion.js` and `consent.js` in that order. |
| `portal/app.js` | Markdown renderer, chapters, hash routing, role panels, gate checklists, search. Hands each `mermaid` block to `schemes.js`. Exposes `window.CADF`. |
| `portal/schemes.js` | Draws the `mermaid` blocks natively (flowchart and sequenceDiagram; hand-set layouts in `LAYOUTS`, automatic layout for anything new), the Home lifecycle loop and the conversation-turn diagram. Exposes `window.Schemes`. No Mermaid library. |
| `portal/workspace.js` | Fillable templates (canvas, evaluation sheet, review questions), projects, export and import. Reads from `window.CADF`. |
| `portal/tldr.js` | The TL;DR deck (`#/tldr/<act>`): the framework as a six-act story, one screen per act (problem, path, before you build, how it talks, when it fails, proof). Each act has a headline, a live visual and a strip of facts. Navigated with the act bar, Next and Back, ←/→ or PageUp/PageDown. Registered with `CADF.registerView()`. |
| `portal/motion.js` | Hero entrance and reading progress with GSAP 3.13 and ScrollTrigger, and mounts the `vendor/taste/` diagrams and scroll moments as ES modules. Optional: if it fails to load, nothing breaks. |
| `portal/consent.js` | Analytics consent. Google Tag Manager (`GTM_ID`) loads only after the visitor clicks Allow, and never starts while `#/templates` is open; if it loaded on another page first, it stays until a reload. "No thanks" is asked again after 3 days (`REASK_MS`). Adds Privacy settings to the footer; any `[data-privacy-settings]` button reopens the banner. Withdrawing clears Google cookies and reloads. |
| `portal/styles.css` | All styling. xDS tokens for light and dark mode are at the top. |
| `portal/vendor/` | `gsap.min.js` and `ScrollTrigger.min.js`, and `taste/` (`diagrams/` for the Home role hub, `moments/` for the phase path animation). All committed. |
| `portal/fonts/` | Geist and Geist Mono variable fonts (OFL), committed and preloaded |
| `portal/index.html` | **Generated, but committed.** Never edit by hand. |
| `portal/og-image.png`, `portal/social/og-image.html` | Link-preview image (1200x630) and its source. The `og:`/`twitter:` tags in `template.html` point to the Netlify URL. |
| `.agents/skills/copywriting/`, `.agents/skills/code-review-and-quality/` | Agent skills (installed from GitHub, tracked in `skills-lock.json`) |
| `.claude/skills/impeccable/`, `.claude/skills/taste-skill/` | Frontend design and critique skills (Claude Code only). `.impeccable/` holds their local audit and critique output. |
| `.claude/launch.json` | Launch configs: the portal on port 8123, plus two style and layout reference sites |
| `.vscode/settings.json` | Terminal auto-approve rules for the build, git and impeccable commands |

## Branches

- `main` is the published version.
- `canvas-simplify-v1.3` was the branch for the canvas rework. It's merged into `main`.

## How the pieces fit together

```text
Framework vX.Y.md ──build.py──▶ template.html + JSON-encoded Markdown ──▶ index.html
                                                                           │
                                     app.js (window.FRAMEWORK_MD) ─────────┤
                     workspace.js, tldr.js, motion.js (window.CADF) ─────────────┘
```

- `build.py` picks the highest-numbered `Conversational AI Design Framework v*.md` by version number. It uses the Python standard library only.
- `app.js` parses the Markdown at runtime in the browser. Nothing is pre-rendered.
- **Chapters come from `## ` headings.** Leading numbers such as `6.` are ignored.
  - `Phase N · Name` headings become phase chapters automatically.
  - Other headings are matched against the `DEF` list near the top of `app.js` (Start here, Lifecycle, Roles, Rules, Templates, Adoption, About).
  - Headings that don't match go into "About this version", so content never disappears.
  - A `DEF` entry with `hidden: true` stays out of the sidebar, home cards and prev/next links, but is still reachable by URL. "About this version" is hidden this way (`#/about`).
- **Templates page:** each `### ` tool under `## Templates` gets its own route, in this order: `#/templates/canvas`, `#/templates/review`, `#/templates/evaluation`. `TPL_KEYS` and `TPL_ORDER` in `app.js` set the keys and order. Old in-page anchors redirect to the matching route.
- `workspace.js` reads the canvas questions, prompts, owners and examples from the canvas table in the Markdown, and the extra checks from the list under it. Every question is a plain-text answer. A prompt that says "per line" marks the capability list that the evaluation sheet uses.
- Full-width pages that aren't chapters (such as TL;DR) are added with `CADF.registerView(slug, view)`.
- The four roles are hard-coded in `ROLES` in `app.js`: `Product owner`, `Design`, `Development`, `Data Science`. Role tables use the `●` `◐` `○` symbols.

## Common tasks

| Task | What to do |
| --- | --- |
| Change framework content | Edit the newest `v*.md`, then run `python3 portal/build.py` and commit both the Markdown and `portal/index.html`. |
| Start a new framework version | Copy to `... v1.4.md`, update the title and date line, and rename the "What changed" section to v1.4. Move the old notes under **Earlier, in v1.3:**. The build picks up the new file automatically. |
| Add a new `## ` section | Make sure it matches a `DEF` entry in `app.js`, or add one. Otherwise it lands in "About this version". |
| Add or change a canvas question | Update the canvas table under `### AI Use Case Canvas` in the Markdown. Keep "per line" in the capability prompt. |
| Change the TL;DR | Update `TLDR.md` and the hand-written copy in `portal/tldr.js`. |
| Change portal behaviour or style | Edit `app.js`, `schemes.js`, `workspace.js`, `tldr.js`, `motion.js`, `consent.js`, `styles.css` or `template.html`, then rebuild so the cache-busting hashes update. |
| Check and preview | `node --check portal/app.js && python3 portal/build.py && python3 -m http.server 8123 --directory portal`, then open <http://localhost:8123/>. |

## Conventions and constraints

- **No dependencies and no tooling.** Plain HTML, CSS and vanilla JS (IIFE, `'use strict'`). No npm, bundler, framework or tests. Don't add any unless you're asked to.
- **The Markdown is the only content source.** Don't hard-code framework text in the portal. Derive it from the Markdown so content edits need only a rebuild. The one exception is `tldr.js`: it reads lists and tables from the Markdown, but its story copy and the illustrative chat are hand-written, so review it when the framework changes.
- **Supported Markdown subset:** headings, paragraphs, lists, tables (with `:---:` centering), task lists (`- [ ]` become tickable gate checklists), blockquotes, `mermaid` code blocks (flowchart/graph and sequenceDiagram only, drawn by `schemes.js`), inline bold, italic, code and links. Check that anything else renders in the portal before you use it.
- **Browser storage keys** are versioned and prefixed `cadf.`: `cadf.checks.v1`, `cadf.theme.v1`, `cadf.projects.v1`, `cadf.consent.v1`. If you change a stored data shape, bump the version or migrate the old data. Don't break existing saved data. For example, `migrateCanvas()` in `workspace.js` keeps answers from the old 14-row canvas as "From the previous canvas".
- **Escape all user and Markdown text** with `esc()` / `inline()` before inserting it as HTML. Imports are capped (`MAX_IMPORT` 1 MB, `MAX_STR` 20,000 chars).
- **Styling follows xDS** ([DESIGN.md](DESIGN.md)). Use the CSS custom properties at the top of `styles.css`, not raw colour values. Support light and dark mode. Keep the portal keyboard accessible and print friendly.
- **Motion is an add-on.** Respect `prefers-reduced-motion`, and never hide content in a way that leaves it hidden if GSAP fails to load.
- **Everything the portal needs is committed in `portal/`.** The only CDN use is a fallback: GSAP 3.13 and ScrollTrigger load from `portal/vendor/` first, then jsDelivr (checked with SRI hashes). `vendor/taste/` loads as ES modules, which browsers block on `file://`, so those visuals need a local server. Fonts are Geist from `portal/fonts/`.
- **Writing style for the framework and docs:** plain English, short sentences, active voice, "the team" or "you". Recent versions deliberately shortened and simplified the text, so keep it that way. Use the `copywriting` skill for larger rewrites, and `impeccable` or `taste-skill` for portal design work.

## Gotchas

- Forgetting to rebuild after editing the Markdown or any portal file leaves `portal/index.html` stale, and the browser may keep old cached JS or CSS.
- Renaming a `## ` heading can move it to a different chapter or into "About this version". Check the `DEF` matchers.
- Renaming headings changes section slugs, which breaks deep links. Renaming a `### ` template heading can also change its route if it isn't in `TPL_KEYS`.
- Saved checklist ticks are keyed by chapter plus a hash of the item text. Rewording an exit-gate item resets its saved tick for every reader.
- `DESIGN.md` describes xDS for a React + Tailwind stack. The portal applies the same tokens and rules in plain CSS. It doesn't use React or Tailwind.
