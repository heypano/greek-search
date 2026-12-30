# `@heypano/greek-search`

Ένα JS package για node ή browser (με TypeScript types) με μεθόδους που διευκολύνουν την αναζήτηση ελληνικού κειμένου.

A JS package for node or the browser (TypeScript types included) for searching modern Greek text: ignores accents, case and final sigma, reads decomposed input and look-alike letters, and optionally matches **greeklish** and **other forms of a word**.

```
npm i @heypano/greek-search
```

CommonJS and ESM builds with types for both, **no runtime dependencies**.

## Quick start

```js
import { greekSearch, greekFilter, greekParts } from "@heypano/greek-search";

greekSearch("Κάποιος ΆλΛοΣ", "αλλος");                    // true
greekSearch("Ο γιατρός", "giatros", { greeklish: true }); // true

greekFilter(["Κοτόπουλο με ρύζι", "Ρύζι", "Μουσακάς"], "ρυζι");
// ["Ρύζι", "Κοτόπουλο με ρύζι"]

greekParts("Του γιατρού", "γιατρός", { forms: true });
// [{ text: "Του ", hit: false }, { text: "γιατρού", hit: true }]
```

| function | what it does |
|---|---|
| `greekSearch(text, query, options?)` | is it there |
| `greekMatches(text, query, options?)` | where it is, as offsets |
| `greekFilter(items, query, options?)` | the items it is in, best first |
| `greekParts(text, query, options?)` | marked pieces and snippets |
| `greekSame(a, b, options?)` | the same word or name |
| `greekStore`, `greekFts5`, `greekStoredQuery`, `greek.sql` | a stored index |
| `soundKey(word)`, `greekForms(word)` | the two tables themselves |
| `greekNormalize`, `foldGreek`, `foldGreekWithMap`, `projectHomoglyphs` | the fold |
| `greekCompare`, `greekCollator(options?)` | sorting |

## `greekSearch(text, query, options?)`

Επιστρέφει εάν το `text` περιέχει το `query`, ασχέτως τόνων, κεφαλαίων και τελικών ς.

```js
greekSearch("Κάποιος ΆλΛοΣ", "αΛλΌσ");                      // true
greekSearch("Κάποιος άλλος".normalize("NFD"), "αλλος");     // true  (decomposed text)
greekSearch("Oδύσσεια", "Οδύσσεια");                        // true  (Latin O)
greekSearch("καλή\nμέρα", "καλή μέρα");                     // true  (line break, double space)
greekSearch("Κοτόπουλο με ρύζι", "ρυζι κοτο");              // false (one phrase)
greekSearch("Κοτόπουλο με ρύζι", "ρυζι κοτο", { words: true }); // true
```

The old positional form `greekSearch(text, query, caseSensitive, extraConversions)` still works.

## `greekMatches(text, query, options?)`

Offsets into the **original** text, in order and never overlapping.

```js
greekMatches("Ο γιατρός και ο γιατρός", "ΓΙΑΤΡΟΣ");
// [{ start: 2, end: 9 }, { start: 16, end: 23 }]

greekMatches("Ο γιατρός", "giatros", { greeklish: true });
// [{ start: 2, end: 9, kind: "greeklish" }]
```

`kind` says why a place is there: `"form"`, `"greeklish"`, or absent, which means as typed. With `words`, the places of whichever words are there are returned.

## `greekFilter(items, query, options?)`

Every word of the query, in any order. As typed comes first, then other forms, then greeklish; the start of a word before its middle; then the shorter text. An empty query gives every item.

```js
const foods = [
  { name: "Κοτόπουλο με ρύζι", brand: "Σπίτι" },
  { name: "Ρύζι μπασμάτι", brand: "Agrino" },
];
greekFilter(foods, "rizi kotop", {
  text: (f) => [f.name, f.brand], // the most telling first
  greeklish: true,
  limit: 20,
}); // [foods[0]]

greekFilter(["Μουσακάς", "Παστίτσιο"], "μουσκας", { typos: true });
// ["Μουσακάς"]
```

With `greeklish`, a query matches inside a word only from 5 letters, which is right for running text. For a list of names, lower it:

```js
greekFilter(["Τυρόπιτα", "Μουσακάς"], "pita", { greeklish: true });                // []
greekFilter(["Τυρόπιτα", "Μουσακάς"], "pita", { greeklish: true, insideFrom: 4 }); // ["Τυρόπιτα"]
```

Under 5 letters, a query that sounds as only two ("riou" is one sound, "ri", for ριου) still matches at the start of words only, or it would be in nearly everything.

`typos` forgives one wrong letter (words of 5 letters or more) or a spelling that sounds the same (4 or more), and only for a word nothing was found for.

## `greekParts(text, query, options?)`

The text cut into pieces, ready for `<mark>`. The query is read as words; places from `greekMatches` can be given instead. Without `around`, joining the pieces gives the text back exactly.

```js
greekParts("Ο γιατρός του χωριού", "χωριου γιατρος");
// [{ text: "Ο ", hit: false }, { text: "γιατρός", hit: true },
//  { text: " του ", hit: false }, { text: "χωριού", hit: true }]

const long = "Το ιατρείο άνοιξε ξανά. Ο γιατρός του χωριού δέχεται κάθε πρωί και κάθε απόγευμα.";
greekParts(long, "γιατρός", { around: 30 }).map((p) => (p.hit ? `[${p.text}]` : p.text)).join("");
// "…ξανά. Ο [γιατρός] του χωριού…"
```

## `greekSame(a, b, options?)`

```js
greekSame("ΓΙΩΡΓΟΣ", "γιώργος");                                  // true
greekSame("Giorgos", "Γιώργος", { greeklish: true });             // true
greekSame("Maria", "Μαρία Παπαδοπούλου", { greeklish: true });    // false (the whole text)
```

## Options

| Option | Default | |
|---|---|---|
| `greeklish` | off | Greek written in Latin letters, both ways |
| `forms` | off | other forms of a noun, adjective or name |
| `words` | off | every word of the query, in any order (always on in `greekFilter`) |
| `insideFrom` | 5 | with `greeklish`: from how many letters a query matches inside a word (at least 2); not for the stored index |
| `wholeWord` | off | whole words only |
| `synonyms` | none | groups of words that stand for each other |
| `ignore` | none | characters to read past, such as emoji |
| `caseSensitive`, `accentSensitive` | off | for what is as typed; forms and greeklish ignore both |
| `homoglyphs`, `letterforms` | on | look-alike Latin and Cyrillic letters; `ϲ ϑ µ` and maths Greek |

`greekFilter` also takes `text`, `limit` and `typos`; `greekParts` takes `around`; `greekSame` takes only `greeklish`.

```js
greekSearch("Άλλος ιατρός", "γιατρός", { synonyms: [["γιατρός", "ιατρός"]] });      // true
greekSearch("καλη 🌞 μέρα", "καλημέρα", { ignore: /[\p{Extended_Pictographic}\s]/u }); // true
```

### Greeklish

```js
const greeklish = { greeklish: true };
greekSearch("Θεσσαλονίκη", "thessaloniki", greeklish); // true
greekSearch("Θεσσαλονίκη", "8essalonikh", greeklish);  // true
greekSearch("Κοτόπουλο", "kot", greeklish);            // true  (still typing)
greekSearch("ti vra einai", "ώρα", greeklish);         // true  (Greek keyboard letter for letter)
greekSearch("that", "chat", greeklish);                // false (English with English: as written)
```

- It only ever joins a Greek word with a Latin one. English with English and Greek with Greek are compared as written.
- From the start of a word; inside a word only from 5 letters (`insideFrom`).
- A Greek word under 4 letters meets only a whole Latin word, or "και" would be in "center".
- `8 3 4 9 0` are letters only next to a Latin letter, so 2008 is not 2009.

How: one sound key per word, the same for both scripts (`soundKey("κουμπί") === soundKey("koumpi")`), so some words that sound alike merge, as τείχος and τοίχος do.

### Other forms of a word

```js
const forms = { forms: true };
greekSearch("Οι γιατροί της πόλης", "γιατρός", forms);  // true
greekSearch("Δικαιώματα ανθρώπων", "άνθρωπος", forms);  // true
greekSearch("Ένας μεγάλος χώρος", "χώρα", forms);       // false
```

A table of endings, not a dictionary: the query word is written out in its possible forms and the text decides which exist. It finds nearly all the forms of nouns, adjectives and names, and a few words too many (μονός and μονή look like one word to it). Leave it off for lists of people: Κωνσταντίνος would also find Κωνσταντίνα.

## Stored index

Store two columns next to each text: the folded `body` and the sound `keys`.

```js
greekStore("Ο γιατρός");                          // { body: "ο γιατροσ", keys: "ggiatros" }
greekStore("Maria Papadopoulou", { latin: true }); // keys for Latin words too
```

Latin words get keys only when the text reads as greeklish, since keys for all English would swell the index; `latin: true` gives them always, which is right for lists of names.

**Every stored key must be built again when you move to a version that changes the key table.** The release notes say so when it does.

### SQLite (FTS5)

```js
import { DatabaseSync } from "node:sqlite";
import { greekStore, greekFts5 } from "@heypano/greek-search";

const db = new DatabaseSync(":memory:");
db.exec(`create virtual table search using fts5(body, keys, tokenize="unicode61 remove_diacritics 0")`);
const insert = db.prepare("insert into search (rowid, body, keys) values (?, ?, ?)");
for (const [id, text] of [[1, "Οι γιατροί της πόλης"], [2, "Weekly menu"]]) {
  const { body, keys } = greekStore(text);
  insert.run(id, body, keys);
}
db.prepare("select rowid from search where search match ?")
  .all(greekFts5("giatros", { greeklish: true, forms: true })); // [{ rowid: 1 }]
```

The index finds the rows; `greekParts` marks them. For "exact first", ask once without options, then with. For another database, `greekStoredQuery(query, options)` gives the same query as plain lists:

```js
greekStoredQuery("και", { greeklish: true });
// [{ starts: ["και"], words: ["kai"], keys: [], keyWords: ["lke"] }]
```

`starts` and `words` are looked for in `body` (starts of words, whole words), `keys` and `keyWords` in `keys`. Any of them will do for a word; every word of the query has to be found.

### Postgres

The package ships `greek.sql` (`node_modules/@heypano/greek-search/greek.sql`), with two functions made from the same tables as the code: `greek_fold(text)` and `greek_key(text)`. Put it in a migration. It needs Postgres 13 or later, a UTF8 database and a locale that can lowercase Greek (not `C`).

```sql
create extension if not exists pg_trgm;
alter table client
  add column name_fold text generated always as (greek_fold(name)) stored,
  add column name_key  text generated always as (' ' || greek_key(name)) stored;
create index on client using gin (name_fold gin_trgm_ops);
create index on client using gin (name_key gin_trgm_ops);

-- $1: what was typed, with % _ \ escaped
select * from client
where name_fold like '%' || greek_fold($1) || '%'
   or ((greek_fold($1) ~ '[a-z]') <> (name_fold ~ '[a-z]')   -- greeklish: the other script only
       and name_key like '% ' || greek_key($1) || '%');
```

`greek_fold` leaves look-alike Latin letters inside Greek words as they are, unlike the JavaScript. `greek_key` is right for names; for long texts let JavaScript write `greekStore`'s columns.

### MiniSearch

```js
import MiniSearch from "minisearch";
import { greekNormalize, soundKey, greekForms } from "@heypano/greek-search";

const split = (s) => greekNormalize(s).match(/[\p{L}\p{N}]+/gu) ?? [];
const isGreek = (w) => /[α-ω]/.test(w);
// the sound key as a second term, marked with the script (no word starts with #)
const key = (w) => `#${isGreek(w) ? "g" : "l"}${soundKey(w)}`;
const other = (w) => `#${isGreek(w) ? "l" : "g"}${soundKey(w)}`;

const index = new MiniSearch({ fields: ["title"], tokenize: split, processTerm: (w) => [w, key(w)] });
index.addAll([{ id: 1, title: "Οι γιατροί της πόλης" }, { id: 2, title: "Weekly menu" }]);

function search(query) {
  return index.search({
    combineWith: "AND",
    queries: split(query).map((word) => {
      const greeklish = word.length > 2 ? [other(word)] : [];
      return {
        combineWith: "OR",
        tokenize: (s) => s.split(" "),
        processTerm: (t) => t,
        prefix: (t) => t === word || greeklish.includes(t),
        queries: [word, ...[...greekForms(word)].filter((f) => f !== word), ...greeklish],
      };
    }),
  });
}
search("giatroi").map((r) => r.id); // [1]
```

## Folding and sorting

```js
greekNormalize("Άλλος Κόσμος");                // "αλλοσ κοσμοσ"
["Ω", "Α", "Ζ", "ά", "Β"].sort(greekCompare);  // Α, ά, Β, Ζ, Ω
```

To compare many texts often, fold them once with `greekNormalize` and compare with `includes`. `foldGreekWithMap` also says where each character came from.

## What it does not do

- **Verbs.** `forms` covers nouns, adjectives and names.
- **Polytonic Greek.** Only the oxia forms, which fold onto tonos.
- **Turn greeklish into Greek**, or make slugs.
- **Typing mistakes in stored texts**: `typos` is for lists in memory.
- **A word that mixes Greek and Latin letters** is read as Greek as a whole, so a single Latin letter of it is not found alone.
- **Old Safari**: greeklish, `typos` and `greekStore` need Safari 16.4 or later (regular expression lookbehind). Everything else loads and works without it.

## Moving from 2.x

- Without `greeklish`, calls give the same answers, and a few more: a line break or double space between two words, a soft hyphen, a Latin word glued to a Greek one. Overlapping places are now one.
- **With `greeklish`, results change on purpose.** 2.x joined English with English ("chat" found "that") and lost words that were there ("carrot" missed "Carrots"). Neither happens now.
- With `greeklish`, a query of 4 letters or fewer no longer matches inside a word: "pita" found "Τυρόπιτα" in 2.x. For lists of names pass `insideFrom: 4`.
- **Keys you stored (made with `greekKey`) must be built again** with `greekStore`.
- Deprecated, still here with the same output:

| 2.x | Use |
|---|---|
| `greekKey`, `greekKeyWithMap`, `greeklishKeys` | `greekSearch`, `greekMatches` with `greeklish`; `soundKey`, `greekStore` |
| `getRegExp`, `getRegExpContent`, `conversions` | `greekSearch`, `greekMatches`, `greekParts` |
| `extraConversions` | `synonyms` (with `extraConversions`, `words`, `forms` and `greeklish` are not applied) |
| `trimAround` | `greekParts` with `around` |
| `maxKeys` | leave it out: it is ignored |

`getRegExp` returns an expression with the `g` flag, which is **stateful**: `test` and `exec` move `lastIndex`.

## Notes

Greek ordinals such as `ΦΕΚ Α΄ 251` are preserved: the library normalizes with `NFC` and an explicit letterform table, not `NFKC`, which would split them in two.
