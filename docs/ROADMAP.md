# Personal Handwriting Renderer

Each step requires a separate plan and explicit approval.

| Step | Scope | Status |
| --- | --- | --- |
| 0 | Set up Vite, React, strict TypeScript, pnpm, Vitest, directories, commit script, ignore rules and docs | Complete |
| 1 | Lay out and wrap English text on plain paper with a temporary font | Complete |
| 2 | Define glyph types, store glyphs in IndexedDB and render dummy samples | Complete |
| 3 | Print a glyph sheet, import a photo locally, align it, crop variants and remove the background | Pending |
| 4 | Normalize glyph size and baseline | Pending |
| 5 | Add seeded naturalization and sliders for ink darkness, vertical jitter, rotation, scale, line slant and spacing | Pending |
| 6 | Add lined, grid and plain paper backgrounds and final effects | Pending |
| 7 | Export PNG and PDF | Pending |
| 8 | Support Persian isolated, initial, medial and final forms, RTL and mixed bidirectional text | Pending |
| 9 | Explore an agent that adjusts render settings from a text description | Optional, pending |

## Step 0 verification

- Run `pnpm install --frozen-lockfile` on a fresh checkout.
- Run `pnpm dev` and open the printed URL.
- Run `pnpm test` to check the title and `pnpm build` to type-check and build.
- Run `git status --short` before committing. Keep private files of any format
  under `handwriting/`. Common photo and raster image extensions are also
  ignored throughout the repository.

## Step 1 verification

- Run `pnpm dev` and replace the sample letter with English text. Check that
  edits immediately replace the previous preview on the white A4 canvas.
- Enter two consecutive newlines and a word of 100 characters. Check that
  the blank line remains and the long word wraps inside the margins.
- Enter 30 numbered lines. The editor retains all lines and the preview shows
  the first 27 full lines. Reloading restores the sample letter.
- Run `pnpm test` and `pnpm build`. The temporary font is Georgia with a
  system serif fallback, so line breaks may vary across devices.

## Step 2 verification

- Open the app and type mixed-case English, digits and punctuation. Check a
  long word and blank lines. Unsupported code points appear as question marks.
- Inspect IndexedDB in browser developer tools. A fresh origin contains 102
  transparent PNG records in `handwritten` → `glyphs`, keyed by character,
  form and variant. The sample set uses isolated form and variant zero.
- Reload. The editor resets to the sample letter, while existing glyphs are
  reused. Local development and GitHub Pages have separate browser storage.
- Run `pnpm test` and `pnpm build` to check layout, rendering and types.

## Continuous integration and deployment

GitHub Actions runs tests and a production build on pull requests and pushes
to `master`. Successful builds on `master` deploy only the contents of `dist`
to [GitHub Pages](https://azcpcf.github.io/handwritten/). To reproduce the
production build locally, run `pnpm build --base=/handwritten/`.
