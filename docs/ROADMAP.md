# Personal Handwriting Renderer

Each step requires a separate plan and explicit approval.

| Step | Scope | Status |
| --- | --- | --- |
| 0 | Set up Vite, React, strict TypeScript, pnpm, Vitest, directories, commit script, ignore rules and docs | Complete |
| 1 | Lay out and wrap English text on plain paper with a temporary font | Complete |
| 2 | Define glyph types, store glyphs in IndexedDB and render dummy samples | Complete |
| 3 | Print a glyph sheet, import a photo locally, align it, crop variants and remove the background | Complete |
| 3.5 | Import eight ordered rows from unprinted paper with OpenCV.js and correct individual crops | Complete |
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

## Step 3 verification

1. Select **Add handwriting** and **Print A4 sheet**. Use A4 portrait at 100%
   with headers and footers off. Print up to three copies. There are 101
   cells because spaces retain their original advance without ink.
2. Fill a few cells below their labels with black or dark blue ink. Keep
   letters inside the boxes and leave some cells blank. Photograph the flat
   sheet upright in even light with all four markers visible.
3. Use **Choose photo** and center each ring on its matching black square.
   Drag or use arrow keys (Shift for larger increments). Pick sample 1, 2
   or 3, then select **Extract characters**.
4. Inspect the results. Toggle unwanted tiles off or go back to adjust the
   alignment. Printing, alignment and review do not modify stored glyphs.
5. Save and type the letters in the editor. Reload and verify the saved
   samples persist. Only selected characters in the chosen slot are replaced.
   The lowest numbered handwritten slot wins. Others remain available for
   later variation. Repeat with a different slot for each additional copy.

The original photo stays in memory during import. Only selected transparent
PNGs and their metrics are saved in IndexedDB. Clear browser site data only
if you intend to lose the stored handwriting. Strong shadows, page curvature
and imprecise alignment can leave artifacts. Samples use one fixed paper
scale until step 4.

## Step 3.5 verification

1. Choose **Add handwriting → Plain paper**. Copy these rows onto plain white
   portrait paper in dark ink. Separate characters by about 1 cm, keep the
   rows distinct and leave a margin around the writing.

   ```text
   A B C D E F G H I J
   K L M N O P Q R S T
   U V W X Y Z
   a b c d e f g h i j
   k l m n o p q r s t
   u v w x y z
   0 1 2 3 4 5 6 7 8 9
   . , ! ? : ; ' " - +
   ```

2. Photograph the whole page upright against a darker background. Choose the
   photo and verify all four rings, moving them to the paper corners if needed.
3. Choose a sample slot and **Extract characters**. Check all 72 labels. The
   app assigns characters by position in each row. It cannot recognize
   arbitrary text or detect swapped characters. Count mismatches trigger a
   warning. Connected letters and uneven spacing may shift subsequent labels.
4. Test **Skip** and then **+ Add**. Drag a rectangle around the letter on
   the corrected page, including its dots. Confirm with **Use selection**.
   Save and check the preview after reloading. Only confirmed crops replace
   records for the selected slot. Use a separate browser profile for tests.
5. Run `pnpm test` and `pnpm build`. The OpenCV integration test uses a
   synthetic tilted page with uneven lighting. Physical photos still need
   evaluation. The OpenCV runtime loads from the app origin on demand for
   plain-paper photos. Image processing and storage remain local.

## Continuous integration and deployment

GitHub Actions runs tests and a production build on pull requests and pushes
to `master`. Successful builds on `master` deploy only the contents of `dist`
to [GitHub Pages](https://azcpcf.github.io/handwritten/). To reproduce the
production build locally, run `pnpm build --base=/handwritten/`.
