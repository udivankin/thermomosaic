# Businka · Бусинка

[Open the editor](https://udivankin.github.io/thermomosaic/)

Design fuse bead mosaics with a 15-color palette, a library of 112 patterns and printable A4 sheets. Import a screenshot or photo to detect the bead grid, adjust its corners and dimensions, and correct the preview before applying it.

Use **EN / RU** to change languages. The interface, pattern library and PDF labels follow your choice. Custom names stay as written. The app processes images locally and saves the current design, sheet layout and language in browser storage on the current site.

## Local development

Use Bun 1.5.0. Run the following commands and open the URL printed by the server. Refresh after source edits.

```sh
bun install --frozen-lockfile
bunx playwright install chromium --only-shell
bun run dev
```

| Command | Purpose |
| --- | --- |
| `bun lint src tests tools` | Lint with Bun |
| `bun fmt src tests tools` | Format source and tests |
| `bun test` | Run detector tests and Playwright in headless Chromium |
| `bun run test:e2e` | Exercise the production app under the Pages subpath |
| `bun run build` | Bundle React and copy the library into `dist/` |
| `bun run verify` | Check lint, formatting, tests and build |

GitHub Actions verifies pull requests and publishes successful builds from main to GitHub Pages.

## Patterns

Each PNG under `patterns/` represents one bead per pixel. Transparent pixels leave empty spaces. Run `bun tools/build-patterns.mjs` to refresh the manifest and add English translations to `src/names.json`.

The [tracing skill](.agents/skills/thermomosaic-trace/SKILL.md) describes the reference workflow. Supply your own images locally in `references/`. Source photos and screenshots are excluded from Git.
