# Personal Handwriting Renderer

Turn typed text into realistic handwriting on paper using glyphs cut from the
user's photographed handwriting sheets. Start with English, then add Persian.
Keep all handwriting data in the browser. No backend or external uploads.

## Stack and boundaries

- Use pnpm, Vite, React, strict TypeScript, Canvas 2D, IndexedDB and Vitest.
- Keep the rendering engine in `src/engine`. No React or DOM access except
  Canvas APIs. Identical inputs and seed must yield identical output.
- Put React components in `src/ui` and IndexedDB access in `src/store`.
- Identify each glyph by character, form and variant. Allow multiple samples
  per form and support isolated, initial, medial and final forms later.
- Keep the data model direction-neutral for RTL and mixed bidirectional text.
- Use one JSON-serializable `NaturalizeConfig` for the seed, ink darkness,
  vertical jitter, rotation, scale, line slant and spacing.
- Keep private local samples under the ignored `handwriting/` directory.
  Never commit handwriting data.

## Working agreement

- Follow [the roadmap](docs/ROADMAP.md) one step at a time. Present a short
  plan and wait for explicit approval before starting each step. Stop after it.
- Ask before adding any unrequested features or dependencies.
- Explain work in Persian. Write code, comments and commits in English.
- After each approved step, update the roadmap, test and build, then run
  `pnpm commit <type> <scope> "<message>"` and push to GitHub. Verify the
  Actions run and Pages deployment. Report the commit and how to test.
- The commit script stages all non-ignored changes and formats the subject as
  `type(scope): message`. Check Git status for private data first.

## Local checks

Install with `pnpm install`. Run `pnpm dev` for the app, `pnpm test` for
Vitest and `pnpm build` for strict type checking and the production build.
