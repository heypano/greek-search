# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Read this before committing or pushing

**A push to `main` or `development` publishes to npm by itself**, and on this repo **`feat` is a MAJOR release** and `fix`/`chore` are patches (`.releaserc.json`). There is no minor. `fix!:` or a `BREAKING CHANGE` note on a `fix` still gives only a patch. Work on another branch, and use `fix:` unless a major is meant.

## Project

`@heypano/greek-search` is a zero-runtime-dependency npm package for searching **modern** Greek text: accents, case, final sigma, decomposed input, look-alike characters, greeklish, forms of nouns/adjectives/names, ranking, highlighting and stored indexes. Polytonic Greek and verb forms are out of scope.

## Commands

```bash
npm test                       # jest (ts-jest) over src/**/*.test.ts
npx jest src/fold.test.ts      # single test file
npm run lint                   # typecheck (prelint) then eslint on src
npm run build                  # lint (prebuild) then rollup -> dist CJS + ESM
npm run sql                    # write greek.sql again after changing a table
```

## Structure

| File in `src/` | What |
|---|---|
| `fold.ts`, `homoglyphs.ts`, `letterforms.ts` | the fold everything compares, with the offset map |
| `sound.ts` | one sound key per word for Greek and greeklish (an ordered table), the keyboard table |
| `forms.ts` | rows of endings: the forms a word may have |
| `match.ts` | terms of a query and their places in a folded text |
| `search.ts`, `filter.ts`, `parts.ts`, `stored.ts`, `sort.ts` | the public functions |
| `sql.ts` | writes `greek.sql` from the tables; not in the bundle |
| `greeklish.ts`, `regex.ts`, `conversions.ts`, `trim.ts` | deprecated 2.x surface, same output as before |
| `index.ts` | exports only |

Fold order: symbol letterforms and look-alikes (same length, on cased text, because `Β`/`B` look alike and `β`/`b` do not), then invisible characters, `NFD`, strip `U+0300-U+036F`, `NFC`, lowercase, `ς` to `σ`, runs of white space to one space. `foldWithPlaces` does it letter by letter and keeps both ends of every letter, so a place never cuts an accent.

## Constraints that matter

- **Greeklish only joins a Greek word with a Latin one.** English with English and Greek with Greek are compared as written. 2.x broke this and "chat" found every "that".
- **No regex with lookbehind as a literal.** Safari before 16.4 cannot parse it and the whole bundle would fail to load. The sound rules are strings, compiled on first use.
- **The sound table runs in SQL too.** Keep every rule valid as a Postgres regular expression, then `npm run sql`; a test fails while `greek.sql` is behind. Changing a rule changes stored keys: every user has to build them again, so say it in the release.
- **Places are in order and never overlap**; `greekSearch`, `greekMatches` and `greekFilter` agree. `random.test.ts` holds this.
- **Never normalize with `NFKC`.** `U+0384 GREEK TONOS` decomposes to a space plus an accent, which splits ordinals (`Α΄`). `letterforms.ts` gates on the codepoint first.
- **Never derive uppercase classes with `toLocaleUpperCase()`**: `ΐ` and `ΰ` have no precomposed capital.
- **Do not use `confusables.txt`** for look-alikes: it merges `σ` with `ο`. A look-alike is folded per run of letters, so the Latin word in `NATO-Ρωσία` stays Latin.
- **`\b` is ASCII only**; use `letterBefore`/`letterAt` from `words.ts`.
- **No nested quantifiers in `trimAround`**: that was a real ReDoS.
- No third-party word lists or private texts in the repo: made-up examples and short lists of our own.

## Testing

Tests must run on Node 16 (CircleCI); the SQLite tests skip there. A new fold or table rule needs a fixture the old ones could not have caught. Numbers measured on outside data (greeklish recall, forms accuracy) are not reproducible from the repo: a change to `sound.ts` or `forms.ts` needs them measured again.

## Gotchas

- `tsconfig.json` is the **build** config (`types: []` so jest globals never leak into published `.d.ts`; excludes tests and `sql.ts`). `tsconfig.typecheck.json` is `noEmit` and includes them. Do not run a bare `tsc` with `outDir: dist`.
- `lib` must stay at `ES2020` or later (`String.prototype.matchAll`).
- Rollup mirrors every `dist/*.d.ts` to `.d.mts` and adds `.mjs` to relative specifiers, because `.d.mts` is resolved with ESM rules.
- `escape-string-regexp` is a **devDependency**: ESM only, inlined into both bundles.
- CircleCI runs lint, test, build, then `npx semantic-release` on every push; `development` publishes prereleases. The version in `package.json` is set by the release.
