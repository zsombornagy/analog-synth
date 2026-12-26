# Afterglow

A synthesizer and tracker for the browser. TypeScript, Vite and Vitest, no framework.

Before changing anything, read [docs/decisions.md](docs/decisions.md) for what is settled, [docs/architecture.md](docs/architecture.md) for where things are, and [docs/extending.md](docs/extending.md) for recipes.

## Rules

- Never change the `afterglow.*` storage keys, the `#song=` link format, the ids of parameters, time signatures and tunings, or the order of the drum sounds, models and filters. People's songs depend on them.
- Raise `GENERATOR` when the notes of generated songs change.
- The layers in `src/` are enforced by `tests/architecture.test.ts`.
- Files are in kebab-case. Comments and commits are in plain English: a sentence as the subject, and the reasons below it.
- Texts are plain and explaining. See "Texts" in the decisions.
- Nothing personal, and no keys or passwords, goes into this repository. It is public.

## Publishing

Work happens on the branch `preview`. Finished and tested work is committed and pushed without asking, to `preview` and `main`, which are kept equal. A push to `main` publishes the site.

The steps are in [A release](docs/extending.md#a-release). A release waits for the review and for the full browser run, and both results are read before the push. A command that ends in `echo` or `grep` hides a failed run.
