/**
 * Writes `greek.sql`, the fold and the sound key as Postgres functions, from
 * the tables that the code itself uses. `npm run sql` after changing one; a
 * test fails while the file is behind. Not part of the bundle.
 */
import { INVISIBLE, MARKS } from "./fold";
import { SYMBOL_LETTERFORMS, toLetterform } from "./letterforms";
import { Rule, SOUND_RULES } from "./sound";

/** What `\s` means in JavaScript, spelled out: in Postgres it depends on the locale. */
const SPACE =
  "[\\u0009-\\u000d\\u0020\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]+";

const literal = (s: string) => `'${s.replace(/'/g, "''")}'`;
const replace = (input: string, [from, to]: Rule) =>
  `regexp_replace(${input}, ${literal(from)}, ${literal(
    to.replace(/\$(\d)/g, "\\$1")
  )}, 'g')`;

/** A rule that turns one Greek letter, or any of a few, into one other. */
const isLetter = ([from]: Rule) => /^([α-ω]|\[[α-ω]+\])$/.test(from);

function keyBody(): string {
  const { GREEK_RULES, LATIN_RULES, END_RULES } = SOUND_RULES;
  let body = "greek_fold(t)";
  let letters: Array<[string, string]> = [];
  for (const rule of [...GREEK_RULES, ...LATIN_RULES]) {
    if (isLetter(rule)) {
      // one translate() does the run of them at once
      for (const letter of rule[0].replace(/[[\]]/g, "")) {
        letters.push([letter, rule[1]]);
      }
      continue;
    }
    if (letters.length > 0) {
      body = `translate(${body}, ${literal(
        letters.map(([from]) => from).join("")
      )}, ${literal(letters.map(([, to]) => to).join(""))})`;
      letters = [];
    }
    body = replace(body, rule);
  }
  return `lower(${END_RULES.reduce(replace, `upper(${body})`)})`;
}

export function greekSql(): string {
  const symbols = [...SYMBOL_LETTERFORMS].map((c) => String.fromCharCode(c));
  const plain = `translate(regexp_replace(t, ${literal(
    INVISIBLE.source
  )}, '', 'g'), ${literal(symbols.join(""))}, ${literal(
    symbols.map(toLetterform).join("")
  )})`;
  const unaccented = `normalize(regexp_replace(normalize(${plain}, NFD), ${literal(
    MARKS.source
  )}, '', 'g'), NFC)`;
  const fold = replace(`replace(lower(${unaccented}), 'ς', 'σ')`, [SPACE, " "]);
  return `-- From @heypano/greek-search. Made by \`npm run sql\`: do not edit.
-- greek_fold(text): the text as the package compares it, as foldGreek does,
--   except that look-alike Latin letters inside Greek words are left as they are.
-- greek_key(text): the sound key of every word, as soundKey does.
-- Needs Postgres 13 or later, a UTF8 database and a locale that can lowercase Greek (not "C").

create or replace function greek_fold(t text) returns text
language sql immutable parallel safe strict as $$
  select ${fold}
$$;

create or replace function greek_key(t text) returns text
language sql immutable parallel safe strict as $$
  select ${keyBody()}
$$;
`;
}
