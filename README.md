# AI Product Development Framework

The **Conversational AI Design Framework** gives Product, Design, Development and Data Science a seven-step way to build conversational and generative AI products. The goal is products that solve a real problem, give correct answers and fail safely.

The repository has the framework itself (as Markdown) and an interactive web portal for reading it.

## What's in the repository

| Path | Contents |
| --- | --- |
| `markdowns/Conversational AI Design Framework v1.3.md` | The framework (Markdown source). The portal is built from this file. |
| `markdowns/Conversational AI Design Framework v1.2.md`, `v1.1.md` | Previous versions |
| `TLDR.md` | The framework in five short sections, for a 30-minute talk |
| `DESIGN.md` | Reference for the xDS design system the portal is styled with |
| [`portal/`](portal/) | Interactive reading portal in plain HTML, CSS and JavaScript. See [portal/README.md](portal/README.md). |
| [`CONTEXT.md`](CONTEXT.md) | Briefing for AI agents and contributors: how the code fits together, conventions and gotchas |
| `.agents/skills/` | Agent skills: copywriting and code-review-and-quality. `.claude/skills/` has the impeccable and taste-skill design skills. |

## The framework at a glance

The framework has seven phases. Each phase ends with an exit-gate checklist: the team passes it, goes back or stops.

1. **Discover**: is the problem real?
2. **Define**: what will the AI do?
3. **Model**: how does the conversation flow?
4. **Design**: how does it look and behave?
5. **Validate**: does it work and is it right?
6. **Deliver**: can the team build it?
7. **Learn**: what did real use teach us?

In Discover and Define, the team answers the six questions of the **AI Use Case Canvas** in plain sentences. Each phase spells out which roles lead, which contribute and what each role hands over. A running example (a *KPI investigation assistant*) goes through every phase.

## Run the portal

**Requirement:** Python 3. There's no npm and no build server.

### 1. Build the page

Run this from the repository root:

```bash
python3 portal/build.py
```

The script inlines the newest `Conversational AI Design Framework v*.md` into `portal/template.html` and writes `portal/index.html`. It also adds a version hash to the local JS and CSS links, so browsers don't keep showing old copies. To build from a different file:

```bash
python3 portal/build.py "path/to/file.md"
```

Rebuild whenever you edit the framework Markdown or any portal file.

### 2. Start the server

```bash
python3 -m http.server 8000 --directory portal
```

Then open <http://localhost:8000/> in a browser. If port 8000 is already in use, pick another one (for example `8123`). Press `Ctrl+C` to stop the server.

You can also open `portal/index.html` directly in a browser without a server. Browsers block ES module imports from `file://`, so the Home page role diagram and the phase path animation (from `portal/vendor/taste/`) fall back to plain lists. Use the server to see everything.

### Assets

Everything the portal needs is committed. Nothing loads from a CDN unless a local file is missing.

- `portal/fonts/`: the Geist and Geist Mono variable fonts (SIL Open Font License, see `Geist-OFL.txt`).
- `portal/schemes.js`: draws the framework's `mermaid` code blocks natively. There's no Mermaid library.
- `portal/vendor/`: GSAP and ScrollTrigger for scroll motion (falls back to the jsDelivr CDN with SRI hashes), and `taste/` for the Home page diagrams and scroll moments.

## Publish

Upload these files from `portal/` to any static host, keeping the folder structure: `index.html`, `og-image.png`, `styles.css`, `schemes.js`, `app.js`, `workspace.js`, `tldr.js`, `motion.js`, `consent.js`, `fonts/` and `vendor/`. Azure Static Web Apps, an Azure Storage static website, SharePoint and a Teams website tab all work.
