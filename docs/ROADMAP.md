# Personal Handwriting Renderer

Each step requires a separate plan and explicit approval.

| Step | Scope | Status |
| --- | --- | --- |
| 0 | Set up Vite, React, strict TypeScript, pnpm, Vitest, directories, commit script, ignore rules and docs | Complete |
| 1 | Lay out and wrap English text on plain paper with a temporary font | Complete |
| 2 | Define glyph types, store glyphs in IndexedDB and render dummy samples | Complete |
| 3 | Print a glyph sheet, import a photo locally, align it, crop variants and remove the background | Complete |
| 3.5 | Import eight ordered rows from unprinted paper with OpenCV.js and correct individual crops | Complete |
| 4 | Improve ink contrast and stroke weight, normalize glyph size and baseline, adjust spacing | Complete |
| 5 | Add seeded naturalization and sliders for ink darkness, vertical jitter, rotation, scale, line slant and spacing | Complete |
| 6 | Add plain, lined, grid, cream and spiral notebook paper, lighting, texture and ink controls | Complete |
| 7 | Paginate text and download A4 PDF, PNG and ZIP files locally | Complete |
| 8.1 | Persian contextual forms, RTL and mixed layout with a temporary font | Complete |
| 8.2 | Collect Persian handwriting from unprinted paper | Pending |
| 8.3 | Extract and correct Persian glyphs and connection points | Pending |
| 8.4 | Connect handwritten letters and naturalize words | Pending |
| 8.5 | Integrate Persian handwriting with paper, export and UI | Pending |
| 8.6 | Verify Persian handwriting and mixed documents | Pending |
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
   With naturalization off, the lowest numbered handwritten slot wins.
   Repeat with a different slot for each additional copy.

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

## Step 4 verification

- Load a saved English handwriting set or import one from either paper mode.
  The renderer trims transparent margins, darkens the ink, adds a narrow
  stroke edge and scales each glyph proportionally using character groups.
  Only the in-memory rendering copy changes. Existing IndexedDB PNGs stay
  intact. Automatic detection and manual corrections still belong to import.
- Enter the following at the default 24 px size and 36 px line spacing.
  Check the dots on i and j, the tails on g, j, p and y, and the raised quotes.
  Word spaces advance 12 px on pages with handwritten samples.

  ```text
  The quick brown fox jumps over the lazy dog.
  0123456789

  Dear future me,
  "Keep a little room for surprises."
  ```

- Reload and enter the same text. Ink and spacing should remain unchanged.
  Check wrapping with a longer paragraph. Run `pnpm test` and `pnpm build`.
  Turn off Naturalization for this reference check.

## Step 5 verification

1. Type "Hello, little yellow balloon!" and compare Naturalization off
   (step 4) with Reset (mild). Use seed 2026 for these comparisons.
   The columns below describe manual slider settings.

   | Variation | Mild | Medium | Strong |
   | --- | ---: | ---: | ---: |
   | Rotation (degrees) | 1.5 | 2.7 | 4 |
   | Size (%) | 2 | 4 | 6 |
   | Vertical jitter (px) | 0.7 | 1.3 | 2 |
   | Baseline drift (px) | 0.7 | 1.3 | 2 |
   | Letter spacing (%) | 5 | 10 | 15 |
   | Word spacing (%) | 7 | 14 | 20 |
   | Ink variation (%) | 4 | 8 | 12 |
   | Line slant (degrees) | 0.3 | 0.7 | 1 |

2. Click Randomize, then restore the previous seed. The same text, samples,
   settings and seed reproduce the same page. Controls reset on reload.
3. Import two different samples of a letter into separate slots. Type it
   repeatedly. Successive occurrences should use different samples. With a
   single sample, only its rendering varies. Original PNGs stay unchanged.
4. At maximum settings check long words and paragraphs near both margins.
   Run `pnpm test` and `pnpm build`.

## Step 6 verification

1. Open Paper & ink. Try all five paper styles. Set Plain with both texture
   and light at zero for a white background. Black, Blue and Navy recolor
   only the rendering copy of the ink. Stored samples remain intact.
2. Compare Lined with Blue, Grid with Black, Cream with Navy and Notebook
   with Navy. Use 70% texture, 65% light and shadow, 36 px line spacing,
   mild naturalization and seed 2026 for a repeatable comparison.
3. Vary line spacing from 32 to 52 px. Check that the rules follow the
   writing baseline, including after wrapping. Grid cells are half a line.
   The last full line on the first page changes with the spacing.
4. Type more text and change ink. The renderer reuses the background.
   Change the seed under Naturalization, then restore it. Both texture and
   writing should return to their previous appearance.
5. Reset paper and ink returns to Plain, Black, 35% texture, 25% lighting
   and 36 px spacing. Naturalization settings are independent. Verify on
   a narrow screen too. Run `pnpm test` and `pnpm build`.

## Step 7 verification

1. Paste 64 short numbered lines using the default 36 px spacing. Check
   that pages start at lines 1, 28 and 55. Navigate to the last page,
   shorten the text, and confirm the current page stays in range.
2. Select Download, set a name and choose the current page or all pages.
   Export PNG at 96, 150 and 300 DPI. Check the physical density and
   dimensions (794 × 1123, 1240 × 1754 and 2480 × 3508 respectively).
   The default is 300 DPI. Multiple PNGs download as one numbered ZIP.
3. Export all pages as PDF. Inspect the A4 page count, margins and line
   breaks. PDF pages contain high-quality JPEG images. For lossless
   images use PNG. Both formats redraw original glyphs at output scale
   with the same layout and seeded variation as the preview. Fine paper
   grain is generated at the selected resolution.
4. After the app and glyphs load, disconnect the network and retry the
   downloads. The app uses pdf-lib and fflate locally. It reuses canvas
   buffers across pages. Encoded files still require memory proportional
   to the document size. Use a single page or lower DPI on small devices.
5. Check the dialog on a narrow screen. Run `pnpm test` and
   `pnpm build --base=/handwritten/`.

## Step 8.1 verification

- Paste the following as separate paragraphs. The first two start on the
  right and the third starts on the left. Check the vowel marks, half-space,
  punctuation, clock time, Western digits and English labels.

  ```text
  صبحِ پنج‌شنبه، ساعت ۸:۳۰ از خانه بیرون آمدم.
  لطفاً فایل Sketch (version 2.1) را پیش از جلسه باز کنید.
  Workshop 02 — شنبه، ساعت ۱۴:۳۰ — Room B12
  ```

- Repeat the second sentence until it wraps across pages. Check that the
  paragraph retains its direction and numbers keep their internal order.
  The first nonempty line sets the paper margin side on each page.
- bidi-js resolves paragraph levels and line order. Canvas shapes logical
  runs with a local temporary font. Font availability affects metrics.
  Isolated, initial, medial and final forms are tracked for Persian letters.
  Mixed paragraphs use the temporary font throughout. English-only
  paragraphs continue to use saved glyphs and naturalization. No Persian
  handwriting samples are needed at this step.
- Run `pnpm test` and `pnpm build --base=/handwritten/`.

## Continuous integration and deployment

GitHub Actions runs tests and a production build on pull requests and pushes
to `master`. Successful builds on `master` deploy only the contents of `dist`
to [GitHub Pages](https://azcpcf.github.io/handwritten/). To reproduce the
production build locally, run `pnpm build --base=/handwritten/`.
